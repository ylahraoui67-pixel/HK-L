// HTTP service: serves the static web app and a small JSON API for signed-in users.
// Ownership always comes from the server-side session, never from the request body.
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import connectPg from 'connect-pg-simple';
import express, { type NextFunction, type Request, type Response } from 'express';
import session from 'express-session';
import helmet from 'helmet';
import { z } from 'zod';
import type { Config } from './config.ts';
import { asUser, type Db } from './db.ts';
import type { Oidc } from './oidc.ts';
import { importBody, runBody, runId, solveBody } from './schemas.ts';
import { challengeIds } from './catalog.ts';

declare module 'express-session' {
  interface SessionData {
    userId?: string;
    displayName?: string | null;
    csrf?: string;
    expiresAt?: number;
    login?: { verifier: string; state: string; nonce: string; returnTo: string; startedAt: number };
  }
}

const webRoot = fileURLToPath(new URL('../../web/', import.meta.url));
class HttpError extends Error {
  status: number; code: string;
  constructor(status: number, code: string, message: string) { super(message); this.status = status; this.code = code; }
}
const fail = (status: number, code: string, message: string) => new HttpError(status, code, message);
type Handler = (req: Request, res: Response) => Promise<unknown>;
const route = (fn: Handler) => (req: Request, res: Response, next: NextFunction) => { fn(req, res).catch(next); };

export interface Logger { info(line: Record<string, unknown>): void; error(line: Record<string, unknown>): void }
const consoleLogger: Logger = {
  info: line => console.log(JSON.stringify(line)),
  error: line => console.error(JSON.stringify(line)),
};

export function createApp(config: Config, db: Db, oidc: Oidc, log: Logger = consoleLogger) {
  const app = express();
  app.disable('x-powered-by');
  const issuerOrigin = new URL(config.OIDC_ISSUER).origin;

  // Request log: method, path without query string (the callback query holds the code), status, time.
  app.use((req, res, next) => {
    const started = performance.now();
    res.on('finish', () => log.info({ method: req.method, path: req.path, status: res.statusCode, ms: Math.round(performance.now() - started) }));
    next();
  });

  app.use(helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'self'"],
        // The engine is compiled from bytes, which needs wasm-unsafe-eval. No inline scripts.
        scriptSrc: ["'self'", "'wasm-unsafe-eval'"],
        // The app sets style attributes for bar heights and positions.
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        formAction: ["'self'", issuerOrigin],
        frameAncestors: ["'none'"],
        baseUri: ["'none'"],
        objectSrc: ["'none'"],
      },
    },
    strictTransportSecurity: config.COOKIE_SECURE,
  }));

  // The static app reads config.js. Served from web/ it disables accounts; here it enables them.
  app.get('/config.js', (_req, res) => {
    res.type('text/javascript').set('Cache-Control', 'no-store').send('window.HKL_SERVICE = { api: "/api", login: "/auth/login", logout: "/auth/logout" };\n');
  });
  app.use(express.static(webRoot, { index: 'index.html', fallthrough: true, maxAge: 0 }));

  const Store = connectPg(session);
  app.use(session({
    name: 'hkl.sid',
    secret: config.SESSION_SECRET,
    store: new Store({ pool: db, tableName: 'sessions', createTableIfMissing: false, pruneSessionInterval: 15 * 60 }),
    resave: false,
    saveUninitialized: false,
    rolling: false,
    cookie: { httpOnly: true, sameSite: 'lax', secure: config.COOKIE_SECURE, path: '/', maxAge: config.SESSION_TTL_SECONDS * 1000 },
  }));

  app.use(['/api', '/auth'], (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  app.use('/api', express.json({ limit: '64kb', type: 'application/json', strict: true }));

  // Absolute expiry: the cookie lifetime is also enforced on the server.
  app.use((req, _res, next) => {
    if (req.session?.userId && (!req.session.expiresAt || req.session.expiresAt < Date.now())) {
      req.session.regenerate(() => next());
      return;
    }
    next();
  });

  const user = (req: Request) => {
    const id = req.session?.userId;
    if (!id) throw fail(401, 'signed-out', 'Sign in to use your account.');
    return id;
  };
  // CSRF: unsafe methods need the per-session token in a header, a same-origin Origin
  // header when the browser sends one, and a JSON body type where a body is expected.
  const checkWrite = (req: Request) => {
    const origin = req.get('origin');
    if (origin && origin !== config.HKL_ORIGIN) throw fail(403, 'bad-origin', 'Cross-site request refused.');
    const site = req.get('sec-fetch-site');
    if (site && site !== 'same-origin') throw fail(403, 'bad-origin', 'Cross-site request refused.');
    const sent = Buffer.from(req.get('x-csrf-token') ?? '');
    const expected = Buffer.from(req.session?.csrf ?? '');
    if (!expected.length || sent.length !== expected.length || !timingSafeEqual(sent, expected))
      throw fail(403, 'csrf', 'Missing or invalid CSRF token. Reload the page and try again.');
  };
  const needsJson = (req: Request) => {
    if (!req.is('application/json')) throw fail(415, 'json-required', 'Send the body as application/json.');
  };
  const parse = <T>(schema: z.ZodType<T>, value: unknown): T => {
    const r = schema.safeParse(value);
    if (!r.success) throw Object.assign(fail(422, 'invalid', 'The request did not pass validation.'), {
      details: r.error.issues.slice(0, 10).map(i => ({ path: i.path.join('.'), message: i.message })),
    });
    return r.data;
  };

  // ---- Sign-in ----
  app.get('/auth/login', route(async (req, res) => {
    const returnTo = typeof req.query.return === 'string' && /^#[a-z]+(\/[a-z0-9-]+){0,2}$/.test(req.query.return) ? req.query.return : '#account';
    let start;
    try { start = await oidc.start(); }
    catch { throw fail(503, 'provider-unavailable', 'The sign-in provider is not reachable. Your progress is still saved in this browser.'); }
    req.session.login = { verifier: start.verifier, state: start.state, nonce: start.nonce, returnTo, startedAt: Date.now() };
    req.session.save(err => { if (err) res.status(500).end(); else res.redirect(303, start.url); });
  }));

  app.get('/auth/callback', route(async (req, res) => {
    const pending = req.session.login;
    if (!pending || Date.now() - pending.startedAt > 10 * 60 * 1000)
      throw fail(400, 'login-expired', 'The sign-in attempt expired. Start again from the account page.');
    let identity;
    try { identity = await oidc.finish(new URL(req.originalUrl, config.HKL_ORIGIN), pending); }
    catch (err) {
      log.error({ event: 'login-failed', reason: err instanceof Error ? err.name : 'unknown' });
      throw fail(400, 'login-failed', 'Sign-in did not complete. Try again.');
    }
    const row = await db.query(
      `insert into users (issuer, subject, display_name) values ($1, $2, $3)
       on conflict (issuer, subject) do update set display_name = excluded.display_name, last_sign_in_at = now()
       returning id`, [identity.issuer, identity.subject, identity.name]);
    // New session ID after sign-in prevents session fixation.
    req.session.regenerate(err => {
      if (err) { res.status(500).end(); return; }
      req.session.userId = row.rows[0].id;
      req.session.displayName = identity.name;
      req.session.csrf = randomBytes(32).toString('base64url');
      req.session.expiresAt = Date.now() + config.SESSION_TTL_SECONDS * 1000;
      req.session.save(e => { if (e) res.status(500).end(); else res.redirect(303, '/' + pending.returnTo); });
    });
  }));

  app.post('/auth/logout', route(async (req, res) => {
    if (req.session?.userId) checkWrite(req);
    await new Promise<void>(resolve => req.session ? req.session.destroy(() => resolve()) : resolve());
    res.clearCookie('hkl.sid', { path: '/', httpOnly: true, sameSite: 'lax', secure: config.COOKIE_SECURE });
    res.status(204).end();
  }));

  // ---- API ----
  app.get('/api/session', route(async (req, res) => {
    if (!req.session?.userId) { res.json({ signedIn: false }); return; }
    res.json({ signedIn: true, user: { id: req.session.userId, displayName: req.session.displayName ?? null }, csrfToken: req.session.csrf, expiresAt: new Date(req.session.expiresAt!).toISOString() });
  }));

  app.get('/api/progress', route(async (req, res) => {
    const uid = user(req);
    const rows = await asUser(db, uid, c => c.query(
      `select challenge_id, solved_at, source, self_reported from solved_challenges where user_id = $1 order by coalesce(solved_at, recorded_at)`, [uid]));
    res.json({ items: rows.rows.map(r => ({ challengeId: r.challenge_id, solvedAt: r.solved_at?.toISOString() ?? null, source: r.source, selfReported: r.self_reported })) });
  }));

  // Import guest progress. importId makes retries safe; existing challenges are kept as they are.
  app.post('/api/progress/import', route(async (req, res) => {
    const uid = user(req); checkWrite(req); needsJson(req);
    const body = parse(importBody, req.body);
    const unique = [...new Map(body.items.map(i => [i.challengeId, i])).values()];
    const outcome = await asUser(db, uid, async c => {
      // Claim the import id first. A concurrent retry waits on this row, then sees it.
      const claim = await c.query(
        `insert into progress_imports (user_id, import_id, submitted, added, already_saved)
         values ($1, $2, $3, 0, 0) on conflict (user_id, import_id) do nothing`, [uid, body.importId, unique.length]);
      if (!claim.rowCount) {
        const seen = await c.query('select submitted, added, already_saved from progress_imports where user_id = $1 and import_id = $2', [uid, body.importId]);
        return { ...seen.rows[0], repeated: true };
      }
      const added = unique.length ? (await c.query(
        `insert into solved_challenges (user_id, challenge_id, solved_at, source)
         select $1, x.id, x.at, 'guest-import' from unnest($2::text[], $3::timestamptz[]) as x(id, at)
         on conflict (user_id, challenge_id) do nothing`,
        [uid, unique.map(i => i.challengeId), unique.map(i => i.solvedAt)])).rowCount ?? 0 : 0;
      await c.query('update progress_imports set added = $3, already_saved = $4 where user_id = $1 and import_id = $2',
        [uid, body.importId, added, unique.length - added]);
      return { submitted: unique.length, added, already_saved: unique.length - added, repeated: false };
    });
    res.status(outcome.repeated ? 200 : 201).json({ importId: body.importId, submitted: outcome.submitted, added: outcome.added, alreadySaved: outcome.already_saved, repeated: outcome.repeated });
  }));

  // Record a challenge solved while signed in. Repeating it changes nothing.
  app.put('/api/progress/:challengeId', route(async (req, res) => {
    const uid = user(req); checkWrite(req); needsJson(req);
    const id = req.params.challengeId as string;
    if (!challengeIds.includes(id)) throw fail(404, 'unknown-challenge', 'No challenge has this id.');
    const body = parse(solveBody, req.body);
    const r = await asUser(db, uid, c => c.query(
      `insert into solved_challenges (user_id, challenge_id, solved_at, source) values ($1, $2, $3, 'signed-in')
       on conflict (user_id, challenge_id) do nothing`, [uid, id, body.solvedAt]));
    res.status(r.rowCount ? 201 : 200).json({ challengeId: id, added: !!r.rowCount });
  }));

  app.get('/api/runs', route(async (req, res) => {
    const uid = user(req);
    const rows = await asUser(db, uid, c => c.query(
      `select id, kind, title, runtime, measured_at, created_at, self_reported from experiment_runs
       where user_id = $1 order by created_at desc limit 200`, [uid]));
    res.json({ items: rows.rows.map(r => ({ id: r.id, kind: r.kind, title: r.title, runtime: r.runtime, measuredAt: r.measured_at.toISOString(), savedAt: r.created_at.toISOString(), selfReported: r.self_reported })) });
  }));

  const runColumns = 'id, client_run_id, kind, title, config, results, environment, seed, units, runtime, measured_at, created_at, self_reported';
  const runJson = (r: Record<string, any>) => ({
    id: r.id, clientRunId: r.client_run_id, kind: r.kind, title: r.title, config: r.config, results: r.results,
    environment: r.environment, seed: Number(r.seed), units: r.units, runtime: r.runtime,
    measuredAt: r.measured_at.toISOString(), savedAt: r.created_at.toISOString(), selfReported: r.self_reported,
  });

  app.get('/api/runs/:id', route(async (req, res) => {
    const uid = user(req);
    const id = runId.safeParse(req.params.id);
    if (!id.success) throw fail(404, 'not-found', 'No saved run with this id.');
    const r = await asUser(db, uid, c => c.query(`select ${runColumns} from experiment_runs where id = $1 and user_id = $2`, [id.data, uid]));
    if (!r.rowCount) throw fail(404, 'not-found', 'No saved run with this id.');
    res.json(runJson(r.rows[0]));
  }));

  // Save a run. Results come from the browser and are stored as self-reported.
  app.post('/api/runs', route(async (req, res) => {
    const uid = user(req); checkWrite(req); needsJson(req);
    const b = parse(runBody, req.body);
    const out = await asUser(db, uid, async c => {
      const inserted = await c.query(
        `insert into experiment_runs (user_id, client_run_id, kind, title, config, results, environment, seed, units, runtime, measured_at)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         on conflict (user_id, client_run_id) do nothing returning ${runColumns}`,
        [uid, b.clientRunId, b.kind, b.title, b.config, b.results, b.environment, b.seed, b.units, b.runtime, b.measuredAt]);
      if (inserted.rowCount) return { created: true, row: inserted.rows[0] };
      const existing = await c.query(`select ${runColumns} from experiment_runs where user_id = $1 and client_run_id = $2`, [uid, b.clientRunId]);
      return { created: false, row: existing.rows[0] };
    });
    res.status(out.created ? 201 : 200).json(runJson(out.row));
  }));

  app.delete('/api/runs/:id', route(async (req, res) => {
    const uid = user(req); checkWrite(req);
    const id = runId.safeParse(req.params.id);
    if (!id.success) throw fail(404, 'not-found', 'No saved run with this id.');
    const r = await asUser(db, uid, c => c.query('delete from experiment_runs where id = $1 and user_id = $2', [id.data, uid]));
    if (!r.rowCount) throw fail(404, 'not-found', 'No saved run with this id.');
    res.status(204).end();
  }));

  // Everything stored about the signed-in user, as one JSON file.
  app.get('/api/export', route(async (req, res) => {
    const uid = user(req);
    const data = await asUser(db, uid, async c => {
      const u = await c.query('select id, issuer, subject, display_name, created_at, last_sign_in_at from users where id = $1', [uid]);
      const p = await c.query('select challenge_id, solved_at, recorded_at, source, self_reported from solved_challenges where user_id = $1 order by coalesce(solved_at, recorded_at)', [uid]);
      const i = await c.query('select import_id, submitted, added, already_saved, created_at from progress_imports where user_id = $1 order by created_at', [uid]);
      const r = await c.query(`select ${runColumns} from experiment_runs where user_id = $1 order by created_at`, [uid]);
      return { u: u.rows[0], p: p.rows, i: i.rows, r: r.rows };
    });
    res.set('Content-Disposition', 'attachment; filename="hkl-account-export.json"');
    res.json({
      format: 'hkl-account-export', version: 1, exportedAt: new Date().toISOString(),
      account: { id: data.u.id, issuer: data.u.issuer, subject: data.u.subject, displayName: data.u.display_name, createdAt: data.u.created_at, lastSignInAt: data.u.last_sign_in_at },
      solvedChallenges: data.p.map(r => ({ challengeId: r.challenge_id, solvedAt: r.solved_at, recordedAt: r.recorded_at, source: r.source, selfReported: r.self_reported })),
      imports: data.i.map(r => ({ importId: r.import_id, submitted: r.submitted, added: r.added, alreadySaved: r.already_saved, createdAt: r.created_at })),
      experimentRuns: data.r.map(runJson),
    });
  }));

  // Delete the account row and, through foreign keys, every saved record. Then sign out.
  app.delete('/api/me', route(async (req, res) => {
    const uid = user(req); checkWrite(req);
    await asUser(db, uid, c => c.query('delete from users where id = $1', [uid]));
    await new Promise<void>(resolve => req.session.destroy(() => resolve()));
    res.clearCookie('hkl.sid', { path: '/', httpOnly: true, sameSite: 'lax', secure: config.COOKIE_SECURE });
    res.status(204).end();
  }));

  app.use('/api', (_req, _res, next) => next(fail(404, 'not-found', 'Unknown API route.')));

  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    let status = 500, code = 'server-error', message = 'Something went wrong on the server. Your local progress is unchanged.';
    let details: unknown;
    if (err instanceof HttpError) { status = err.status; code = err.code; message = err.message; details = (err as { details?: unknown }).details; }
    else if (err && typeof err === 'object' && 'type' in err && (err as { type: string }).type === 'entity.too.large') { status = 413; code = 'too-large'; message = 'The request body is too large.'; }
    else if (err && typeof err === 'object' && 'type' in err && (err as { type: string }).type === 'entity.parse.failed') { status = 400; code = 'bad-json'; message = 'The body is not valid JSON.'; }
    else log.error({ event: 'unhandled', path: req.path, error: err instanceof Error ? err.name + ': ' + err.message : 'unknown' });
    if (req.path.startsWith('/auth/') && req.method === 'GET') {
      // Browser navigation: send the learner back to the app with a readable error code.
      res.redirect(303, '/#account/error-' + code);
      return;
    }
    res.status(status).json({ error: code, message, ...(details ? { details } : {}) });
  });

  return app;
}

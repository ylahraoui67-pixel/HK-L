// Integration tests against a real PostgreSQL database and the development OIDC provider.
// Requires the local cluster: npm run db:start
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import pg from 'pg';
import { migrate } from '../src/migrate.ts';
import { Browser, createTestDatabase, iso, startStack, uuid, type Stack } from './helpers.ts';

const dotRun = (clientRunId = uuid()) => ({
  clientRunId, kind: 'dot-benchmark', title: 'FP32 vs FP64, 3 sizes', runtime: 'WebAssembly, Chrome 160', measuredAt: iso(1),
  seed: 20250101, units: { time: 'ns per call', error: 'dimensionless' },
  environment: { userAgent: 'test', hardwareConcurrency: 8, engine: 'webassembly', wasmModuleBytes: 15294, engineSha256: 'a'.repeat(64) },
  config: { sizes: [1024], batchesPerVariant: 5, minBatchMs: 25, variants: ['FP32', 'FP64'], datasets: ['positive'], accuracySize: 1024, generator: 'lcg32' },
  results: {
    timing: [{ n: 1024, variant: 'FP32', callsPerBatch: 100, medianNs: 930, q1Ns: 925, q3Ns: 935, minNs: 920, maxNs: 990 }],
    accuracy: [{ dataset: 'zero-sum', n: 1024, variant: 'FP32', result: -0.004, reference: 0, absoluteError: 0.004, relativeError: null, scaledError: 2e-8 }],
  },
});

let database: Awaited<ReturnType<typeof createTestDatabase>>;
let stack: Stack;

before(async () => {
  database = await createTestDatabase();
});
after(async () => {
  await stack?.close();
  await database?.drop();
});

describe('migrations', () => {
  test('apply to a clean database, roll back and apply again', async () => {
    assert.deepEqual(await migrate(database.owner, 'up'), ['up 001']);
    assert.deepEqual(await migrate(database.owner, 'up'), []);
    assert.deepEqual(await migrate(database.owner, 'down'), ['down 001']);
    const c = new pg.Client({ connectionString: database.owner });
    await c.connect();
    const left = await c.query("select count(*)::int as n from information_schema.tables where table_schema = 'public' and table_name <> 'schema_migrations'");
    assert.equal(left.rows[0].n, 0);
    await c.end();
    assert.deepEqual(await migrate(database.owner, 'up'), ['up 001']);
    stack = await startStack(database);
  });
});

describe('signed out', () => {
  test('static app and security headers', async () => {
    const res = await fetch(stack.origin + '/');
    assert.equal(res.status, 200);
    assert.match(await res.text(), /<title>HK-L Academy<\/title>/);
    assert.match(res.headers.get('content-security-policy')!, /script-src 'self' 'wasm-unsafe-eval'/);
  });
  test('config.js turns accounts on only when served by the service', async () => {
    const res = await fetch(stack.origin + '/config.js');
    assert.match(await res.text(), /HKL_SERVICE = \{ api: "\/api"/);
    const { readFileSync } = await import('node:fs');
    assert.match(readFileSync(new URL('../../web/config.js', import.meta.url), 'utf8'), /HKL_SERVICE = null/);
  });
  test('session reports signed out and data routes refuse', async () => {
    const b = new Browser(stack.origin);
    assert.deepEqual((await b.api('/api/session')).body, { signedIn: false });
    for (const path of ['/api/progress', '/api/runs', '/api/export']) {
      const r = await b.api(path);
      assert.equal(r.status, 401);
      assert.equal(r.body.error, 'signed-out');
    }
    assert.equal(b.cookies.size, 0, 'no cookie before sign-in');
  });
});

describe('signed in', () => {
  const youssef = () => new Browser(stack.origin);
  let y: Browser;
  before(async () => { y = youssef(); await y.signIn('youssef'); });

  test('cookie flags', async () => {
    const res = await fetch(stack.origin + '/auth/login', { redirect: 'manual' });
    const cookie = res.headers.get('set-cookie')!;
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Lax/);
  });

  test('writes need CSRF token, same origin, JSON and a small body', async () => {
    const items = [{ challengeId: 'functions', solvedAt: iso(10) }];
    assert.equal((await y.api('/api/progress/import', { method: 'POST', json: { importId: uuid(), items }, headers: { 'x-csrf-token': 'wrong-token-wrong-token-wrong-tok' } })).status, 403);
    assert.equal((await y.api('/api/progress/import', { method: 'POST', json: { importId: uuid(), items }, headers: { origin: 'https://evil.example' } })).status, 403);
    assert.equal((await y.api('/api/progress/import', { method: 'POST', body: 'x', headers: { 'content-type': 'text/plain' } })).status, 415);
    const big = await y.api('/api/progress/import', { method: 'POST', json: { importId: uuid(), items, pad: 'x'.repeat(70_000) } });
    assert.equal(big.status, 413);
    const bad = await y.api('/api/progress/import', { method: 'POST', json: { importId: uuid(), items: [{ challengeId: 'not-a-lesson', solvedAt: iso() }] } });
    assert.equal(bad.status, 422);
    const extra = await y.api('/api/progress/import', { method: 'POST', json: { importId: uuid(), items, userId: uuid() } });
    assert.equal(extra.status, 422, 'a body cannot name an owner');
    assert.equal((await y.api('/api/progress')).body.items.length, 0, 'nothing written by refused requests');
  });

  test('import is idempotent and keeps existing records', async () => {
    const importId = uuid();
    const items = ['functions', 'arrays-pointers', 'binary-search'].map((challengeId, i) => ({ challengeId, solvedAt: iso(60 - i) }));
    const first = await y.api('/api/progress/import', { method: 'POST', json: { importId, items } });
    assert.equal(first.status, 201);
    assert.deepEqual([first.body.added, first.body.alreadySaved, first.body.repeated], [3, 0, false]);
    const retry = await y.api('/api/progress/import', { method: 'POST', json: { importId, items } });
    assert.equal(retry.status, 200);
    assert.deepEqual([retry.body.added, retry.body.alreadySaved, retry.body.repeated], [3, 0, true]);
    const again = await y.api('/api/progress/import', { method: 'POST', json: { importId: uuid(), items: [...items.slice(1), { challengeId: 'knn', solvedAt: iso(5) }, { challengeId: 'knn', solvedAt: iso(4) }] } });
    assert.deepEqual([again.body.submitted, again.body.added, again.body.alreadySaved], [3, 1, 2]);
    const progress = (await y.api('/api/progress')).body.items;
    assert.equal(progress.length, 4);
    assert.equal((await y.api('/api/session')).body.user.displayName, 'youssef');
    const first3 = progress.find((p: { challengeId: string }) => p.challengeId === 'functions');
    assert.equal(first3.solvedAt, items[0].solvedAt, 'original solve time kept');
    assert.ok(progress.every((p: { selfReported: boolean; source: string }) => p.selfReported && p.source === 'guest-import'));
    const unknownTime = await y.api('/api/progress/import', { method: 'POST', json: { importId: uuid(), items: [{ challengeId: 'gradients', solvedAt: null }] } });
    assert.equal(unknownTime.body.added, 1, 'progress from before solve times were recorded');
    const future = await y.api('/api/progress/import', { method: 'POST', json: { importId: uuid(), items: [{ challengeId: 'logistic', solvedAt: new Date(Date.now() + 86400000).toISOString() }] } });
    assert.equal(future.status, 422);
    const solve = await y.api('/api/progress/matrices', { method: 'PUT', json: { solvedAt: iso() } });
    assert.equal(solve.status, 201);
    assert.equal((await y.api('/api/progress/matrices', { method: 'PUT', json: { solvedAt: iso() } })).status, 200);
    assert.equal((await y.api('/api/progress/nope', { method: 'PUT', json: { solvedAt: iso() } })).status, 404);
  });

  test('saved runs: idempotent, validated, self-reported', async () => {
    const run = dotRun();
    const saved = await y.api('/api/runs', { method: 'POST', json: run });
    assert.equal(saved.status, 201);
    assert.equal(saved.body.selfReported, true);
    const again = await y.api('/api/runs', { method: 'POST', json: run });
    assert.equal(again.status, 200);
    assert.equal(again.body.id, saved.body.id);
    const full = await y.api('/api/runs/' + saved.body.id);
    assert.deepEqual(full.body.config, run.config);
    assert.equal(full.body.seed, 20250101);
    assert.deepEqual(full.body.units, run.units);
    const invalid = structuredClone(run) as Record<string, any>;
    invalid.clientRunId = uuid();
    invalid.results.timing[0].medianNs = 'fast';
    assert.equal((await y.api('/api/runs', { method: 'POST', json: invalid })).status, 422);
    const spoof = { ...dotRun(), selfReported: false };
    assert.equal((await y.api('/api/runs', { method: 'POST', json: spoof })).status, 422);
    assert.equal((await y.api('/api/runs')).body.items.length, 1);
  });

  test('a second session restores the same progress and runs', async () => {
    const second = youssef();
    await second.signIn('youssef');
    assert.notEqual(second.cookies.get('hkl.sid'), y.cookies.get('hkl.sid'));
    assert.equal((await second.api('/api/progress')).body.items.length, 6);
    assert.equal((await second.api('/api/runs')).body.items.length, 1);
  });

  test('two users cannot see or change each other\'s data', async () => {
    const a = new Browser(stack.origin);
    await a.signIn('anas');
    assert.equal((await a.api('/api/progress')).body.items.length, 0);
    assert.equal((await a.api('/api/runs')).body.items.length, 0);
    const yRun = (await y.api('/api/runs')).body.items[0].id;
    assert.equal((await a.api('/api/runs/' + yRun)).status, 404);
    assert.equal((await a.api('/api/runs/' + yRun, { method: 'DELETE' })).status, 404);
    assert.equal((await a.api('/api/runs', { method: 'POST', json: { ...dotRun(), clientRunId: (await y.api('/api/runs/' + yRun)).body.clientRunId } })).status, 201, 'same client id in another account is a separate run');
    const exported = await a.api('/api/export');
    assert.equal(exported.body.solvedChallenges.length, 0);
    assert.equal(exported.body.experimentRuns.length, 1);
    assert.equal((await y.api('/api/runs/' + yRun)).status, 200, 'still there for its owner');
  });

  test('row-level security hides rows when the service forgets the user', async () => {
    const c = new pg.Client({ connectionString: database.app });
    await c.connect();
    assert.equal((await c.query('select count(*)::int as n from experiment_runs')).rows[0].n, 0);
    assert.equal((await c.query('select count(*)::int as n from solved_challenges')).rows[0].n, 0);
    await assert.rejects(c.query(`insert into solved_challenges (user_id, challenge_id, solved_at, source) select id, 'knn', now(), 'signed-in' from users limit 1`));
    await c.end();
  });

  test('export contains everything for this user', async () => {
    const res = await y.request('/api/export');
    assert.match(res.headers.get('content-disposition')!, /attachment/);
    const data = await res.json();
    assert.equal(data.format, 'hkl-account-export');
    assert.equal(data.account.displayName, 'youssef');
    assert.equal(data.solvedChallenges.length, 6);
    assert.equal(data.imports.length, 3);
    assert.equal(data.experimentRuns.length, 1);
    assert.deepEqual(data.experimentRuns[0].results, dotRun().results);
  });

  test('sign-out ends the session, and the old cookie stays dead', async () => {
    const other = youssef();
    await other.signIn('youssef');
    const oldCookie = other.cookies.get('hkl.sid')!;
    assert.equal((await other.api('/auth/logout', { method: 'POST' })).status, 204);
    assert.equal((await other.api('/api/progress')).status, 401);
    const replay = await fetch(stack.origin + '/api/progress', { headers: { cookie: 'hkl.sid=' + oldCookie } });
    assert.equal(replay.status, 401);
    assert.equal((await y.api('/api/progress')).status, 200, 'other sessions stay signed in');
  });

  test('deleting saved data removes the account and signs out', async () => {
    const d = new Browser(stack.origin);
    await d.signIn('delete-me');
    await d.api('/api/progress/import', { method: 'POST', json: { importId: uuid(), items: [{ challengeId: 'knn', solvedAt: iso() }] } });
    await d.api('/api/runs', { method: 'POST', json: dotRun() });
    assert.equal((await d.api('/api/me', { method: 'DELETE', headers: { 'x-csrf-token': 'bad' } })).status, 403);
    assert.equal((await d.api('/api/me', { method: 'DELETE' })).status, 204);
    assert.equal((await d.api('/api/progress')).status, 401);
    const c = new pg.Client({ connectionString: database.owner });
    await c.connect();
    const left = await c.query(`select (select count(*) from users where display_name = 'delete-me')::int as u,
      (select count(*) from experiment_runs r left join users u on u.id = r.user_id where u.id is null)::int as orphans`);
    assert.deepEqual(left.rows[0], { u: 0, orphans: 0 });
    await c.end();
    const back = new Browser(stack.origin);
    await back.signIn('delete-me');
    assert.equal((await back.api('/api/progress')).body.items.length, 0, 'a new sign-in starts empty');
  });

  test('logs hold no cookies, codes or tokens', () => {
    const text = stack.logs.join('\n');
    assert.ok(stack.logs.length > 20);
    assert.doesNotMatch(text, /hkl\.sid|code=|state=|csrf|Bearer|client_secret/i);
  });
});

describe('session expiry and provider outage', () => {
  test('an expired session is refused', async () => {
    const short = await startStack(database, { SESSION_TTL_SECONDS: '1' });
    try {
      const b = new Browser(short.origin);
      await b.signIn('youssef');
      assert.equal((await b.api('/api/progress')).status, 200);
      await new Promise(r => setTimeout(r, 1500));
      const res = await b.api('/api/progress');
      assert.equal(res.status, 401);
      assert.equal((await b.api('/api/session')).body.signedIn, false);
    } finally { await short.close(); }
  });

  test('provider down: sign-in fails clearly, the app still loads', async () => {
    const down = await startStack(database, {}, false);
    try {
      const res = await fetch(down.origin + '/auth/login', { redirect: 'manual' });
      assert.equal(res.status, 303);
      assert.equal(res.headers.get('location'), '/#account/error-provider-unavailable');
      assert.equal((await fetch(down.origin + '/')).status, 200);
      assert.deepEqual(await (await fetch(down.origin + '/api/session')).json(), { signedIn: false });
    } finally { await down.close(); }
  });
});

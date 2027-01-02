// Test harness: a throwaway database on the local cluster, the development OIDC provider
// and the real app on free ports, plus a small browser-like client with a cookie jar.
import { randomBytes, randomUUID } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import pg from 'pg';
import { createApp, type Logger } from '../src/app.ts';
import { loadConfig } from '../src/config.ts';
import { createPool, type Db } from '../src/db.ts';
import { createDevIdp } from '../src/dev-idp.ts';
import { migrate } from '../src/migrate.ts';
import { createOidc } from '../src/oidc.ts';

export const pgBase = process.env.HKL_TEST_PG ?? 'postgres://hkl@127.0.0.1:54329';
const freePort = () => new Promise<number>(resolve => {
  const s = createServer().listen(0, '127.0.0.1', () => { const p = (s.address() as AddressInfo).port; s.close(() => resolve(p)); });
});
const listen = (handler: Parameters<typeof createServer>[1], port: number) =>
  new Promise<Server>(resolve => { const s = createServer(handler).listen(port, '127.0.0.1', () => resolve(s)); });

export async function createTestDatabase() {
  const name = 'hkl_test_' + randomBytes(4).toString('hex');
  const admin = new pg.Client({ connectionString: pgBase + '/hkl' });
  await admin.connect();
  await admin.query(`create database ${name}`);
  await admin.end();
  return {
    name, owner: `${pgBase}/${name}`, app: `${pgBase.replace('//hkl@', '//hkl_app@')}/${name}`,
    async drop() {
      const a = new pg.Client({ connectionString: pgBase + '/hkl' });
      await a.connect();
      await a.query(`drop database if exists ${name} with (force)`);
      await a.end();
    },
  };
}

export interface Stack { origin: string; db: Db; logs: string[]; close(): Promise<void> }

export async function startStack(database: { app: string }, overrides: Record<string, string> = {}, idpUp = true): Promise<Stack> {
  const [appPort, idpPort] = [await freePort(), await freePort()];
  const origin = `http://127.0.0.1:${appPort}`, issuer = `http://127.0.0.1:${idpPort}`;
  const secret = randomBytes(32).toString('base64url');
  const config = loadConfig({
    HKL_PORT: String(appPort), HKL_ORIGIN: origin, DATABASE_URL: database.app,
    SESSION_SECRET: randomBytes(32).toString('base64url'), SESSION_TTL_SECONDS: '3600', COOKIE_SECURE: 'false',
    OIDC_ISSUER: issuer, OIDC_CLIENT_ID: 'hkl-test', OIDC_CLIENT_SECRET: secret, OIDC_ALLOW_INSECURE_HTTP: 'true',
    ...overrides,
  });
  const logs: string[] = [];
  const logger: Logger = { info: l => logs.push(JSON.stringify(l)), error: l => logs.push(JSON.stringify(l)) };
  const db = createPool(config.DATABASE_URL);
  const servers: Server[] = [await listen(createApp(config, db, createOidc(config), logger), appPort)];
  if (idpUp) {
    const idp = createDevIdp({ issuer, clientId: 'hkl-test', clientSecret: secret, redirectUri: origin + '/auth/callback', cookieKey: randomBytes(32).toString('base64url') });
    servers.push(await listen(idp.callback(), idpPort));
  }
  return {
    origin, db, logs,
    async close() {
      for (const s of servers) { s.closeAllConnections(); await new Promise(r => s.close(r)); }
      await db.end();
    },
  };
}

// Browser-like client: keeps cookies per host (like a browser, ports share cookies),
// follows redirects by hand and sends the CSRF header on writes.
export class Browser {
  cookies = new Map<string, string>();
  csrf = '';
  origin: string;
  constructor(origin: string) { this.origin = origin; }
  private store(res: Response) {
    for (const line of res.headers.getSetCookie()) {
      const [pair, ...attrs] = line.split(';');
      const eq = pair.indexOf('=');
      const name = pair.slice(0, eq).trim(), value = pair.slice(eq + 1).trim();
      const expired = attrs.some(a => /^\s*expires=/i.test(a) && Date.parse(a.split('=')[1]) < Date.now()) || value === '';
      if (expired) this.cookies.delete(name); else this.cookies.set(name, value);
    }
  }
  async request(url: string, init: RequestInit & { json?: unknown } = {}) {
    const headers = new Headers(init.headers);
    if (this.cookies.size) headers.set('cookie', [...this.cookies].map(([k, v]) => k + '=' + v).join('; '));
    let body = init.body;
    if (init.json !== undefined) { headers.set('content-type', 'application/json'); body = JSON.stringify(init.json); }
    const method = init.method ?? 'GET';
    if (method !== 'GET' && !headers.has('x-csrf-token') && this.csrf) headers.set('x-csrf-token', this.csrf);
    if (method !== 'GET' && !headers.has('origin')) headers.set('origin', this.origin);
    const res = await fetch(new URL(url, this.origin), { ...init, method, headers, body, redirect: 'manual' });
    this.store(res);
    return res;
  }
  async api(path: string, init: RequestInit & { json?: unknown } = {}) {
    const res = await this.request(path, init);
    const text = await res.text();
    return { status: res.status, headers: res.headers, body: text ? JSON.parse(text) : null };
  }
  // Sign in through the development provider's forms. Returns the final app URL.
  async signIn(user: string) {
    let res = await this.request('/auth/login');
    for (let hops = 0; hops < 20; hops++) {
      if (res.status >= 300 && res.status < 400) {
        const next = new URL(res.headers.get('location')!, res.url || this.origin);
        if (next.origin === this.origin && next.pathname === '/') break;
        res = await this.request(next.href);
        continue;
      }
      const html = await res.text();
      const form = /<form[^>]*action="([^"]+)"[^>]*method="post"/i.exec(html);
      if (!form) throw new Error('Unexpected provider page: ' + res.status);
      const fields = new URLSearchParams();
      for (const m of html.matchAll(/<input[^>]*type="hidden"[^>]*name="([^"]+)"[^>]*value="([^"]*)"/gi)) fields.set(m[1], m[2]);
      if (/name="login"/.test(html)) { fields.set('login', user); fields.set('password', 'any'); }
      res = await this.request(form[1], { method: 'POST', body: fields, headers: { 'content-type': 'application/x-www-form-urlencoded', origin: new URL(form[1]).origin } });
    }
    const session = await this.api('/api/session');
    if (!session.body.signedIn) throw new Error('Sign-in failed for ' + user);
    this.csrf = session.body.csrfToken;
    return session.body;
  }
}

export const uuid = randomUUID;
export const iso = (minutesAgo = 0) => new Date(Date.now() - minutesAgo * 60000).toISOString();

// Environment configuration, validated once at start-up. Secrets stay in server/.env.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const envFile = fileURLToPath(new URL('../.env', import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

const local = (u: string) => ['127.0.0.1', 'localhost', '[::1]'].includes(new URL(u).hostname);
const secret = z.string().min(32, 'must be at least 32 characters').refine(v => v !== 'change-me', 'still a placeholder');

const schema = z.object({
  HKL_PORT: z.coerce.number().int().min(1).max(65535).default(8787),
  HKL_ORIGIN: z.url().transform(v => v.replace(/\/$/, '')),
  DATABASE_URL: z.string().startsWith('postgres'),
  MIGRATION_DATABASE_URL: z.string().startsWith('postgres').optional(),
  SESSION_SECRET: secret,
  SESSION_TTL_SECONDS: z.coerce.number().int().min(1).max(60 * 60 * 24 * 30).default(28800),
  COOKIE_SECURE: z.enum(['true', 'false']).transform(v => v === 'true').default(false),
  OIDC_ISSUER: z.url(),
  OIDC_CLIENT_ID: z.string().min(1),
  OIDC_CLIENT_SECRET: secret,
  OIDC_ALLOW_INSECURE_HTTP: z.enum(['true', 'false']).transform(v => v === 'true').default(false),
  DEV_IDP_PORT: z.coerce.number().int().default(8788),
  DEV_IDP_COOKIE_KEY: z.string().optional(),
}).superRefine((c, ctx) => {
  if (c.OIDC_ALLOW_INSECURE_HTTP && !local(c.OIDC_ISSUER))
    ctx.addIssue({ code: 'custom', message: 'OIDC_ALLOW_INSECURE_HTTP is only allowed for a local issuer' });
  if (!c.COOKIE_SECURE && !local(c.HKL_ORIGIN))
    ctx.addIssue({ code: 'custom', message: 'COOKIE_SECURE must be true for a non-local origin' });
});

export type Config = z.infer<typeof schema>;

export function loadConfig(overrides: Record<string, string | undefined> = {}): Config {
  const parsed = schema.safeParse({ ...process.env, ...overrides });
  if (!parsed.success) {
    // Report which settings are wrong, never their values.
    const problems = parsed.error.issues.map(i => (i.path.join('.') || 'config') + ': ' + i.message);
    throw new Error('Invalid server configuration:\n  ' + problems.join('\n  '));
  }
  return parsed.data;
}

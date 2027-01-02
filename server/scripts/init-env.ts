// Create server/.env from .env.example, replacing each "change-me" with a random secret.
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const target = root + '.env';
if (existsSync(target) && !process.argv.includes('--force')) {
  console.log('server/.env already exists. Use --force to replace it.');
  process.exit(0);
}
const text = readFileSync(root + '.env.example', 'utf8')
  .replace(/=change-me$/gm, () => '=' + randomBytes(32).toString('base64url'));
writeFileSync(target, text, { mode: 0o600 });
console.log('Wrote server/.env with new random secrets.');

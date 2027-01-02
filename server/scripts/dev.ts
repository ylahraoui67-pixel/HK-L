// One command for the local demo: private PostgreSQL, migrations, the development OIDC
// provider and the HK-L service. Stop everything with Ctrl+C (the database keeps running;
// npm run db:stop stops it).
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const run = (cmd: string, args: string[]) => {
  const r = spawnSync(cmd, args, { cwd: root, stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status ?? 1);
};
if (!existsSync(root + '.env')) run(process.execPath, ['scripts/init-env.ts']);
run('sh', ['scripts/local-db.sh', 'start']);
run(process.execPath, ['src/migrate.ts', 'up']);
const children = ['src/dev-idp.ts', 'src/index.ts'].map(file => spawn(process.execPath, [file], { cwd: root, stdio: 'inherit' }));
const stop = () => { children.forEach(c => c.kill('SIGTERM')); process.exit(0); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
children.forEach(c => c.on('exit', code => { if (code) { console.error('A process exited with ' + code); stop(); } }));

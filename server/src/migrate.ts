// Minimal SQL migration runner. Each migration is NNN_name.up.sql with a matching
// NNN_name.down.sql. Applied versions are recorded in schema_migrations.
//   node src/migrate.ts up          apply every pending migration
//   node src/migrate.ts down        roll back the latest migration
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const dir = fileURLToPath(new URL('../migrations/', import.meta.url));

export function migrations() {
  return readdirSync(dir).filter(f => /^\d{3}_[a-z0-9_]+\.up\.sql$/.test(f)).sort()
    .map(f => ({ version: f.slice(0, 3), up: dir + f, down: dir + f.replace('.up.sql', '.down.sql') }));
}

export async function migrate(url: string, direction: 'up' | 'down'): Promise<string[]> {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  const done: string[] = [];
  try {
    await client.query('create table if not exists schema_migrations (version text primary key, applied_at timestamptz not null default now())');
    // One migrator at a time.
    await client.query('select pg_advisory_lock(872401)');
    const applied = new Set((await client.query('select version from schema_migrations')).rows.map(r => r.version as string));
    const list = migrations();
    const steps = direction === 'up' ? list.filter(m => !applied.has(m.version))
      : list.filter(m => applied.has(m.version)).slice(-1);
    for (const m of steps) {
      await client.query('begin');
      try {
        await client.query(readFileSync(direction === 'up' ? m.up : m.down, 'utf8'));
        if (direction === 'up') await client.query('insert into schema_migrations (version) values ($1)', [m.version]);
        else await client.query('delete from schema_migrations where version = $1', [m.version]);
        await client.query('commit');
        done.push(direction + ' ' + m.version);
      } catch (err) {
        await client.query('rollback');
        throw err;
      }
    }
  } finally {
    await client.query('select pg_advisory_unlock(872401)').catch(() => {});
    await client.end();
  }
  return done;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { loadConfig } = await import('./config.ts');
  const config = loadConfig();
  const direction = process.argv[2] === 'down' ? 'down' : 'up';
  const done = await migrate(config.MIGRATION_DATABASE_URL ?? config.DATABASE_URL, direction);
  console.log(done.length ? done.join('\n') : 'Nothing to migrate.');
}

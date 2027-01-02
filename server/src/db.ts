// PostgreSQL access. User-owned rows are only read or written inside asUser(), which sets
// app.user_id for the transaction so the row-level security policies apply.
import pg from 'pg';

export type Db = pg.Pool;
export function createPool(url: string): Db {
  return new pg.Pool({ connectionString: url, max: 10, statement_timeout: 5000 });
}

export async function asUser<T>(db: Db, userId: string, fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await db.connect();
  try {
    await client.query('begin');
    await client.query("select set_config('app.user_id', $1, true)", [userId]);
    const result = await fn(client);
    await client.query('commit');
    return result;
  } catch (err) {
    await client.query('rollback').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

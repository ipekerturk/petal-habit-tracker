import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { readConfig } from '../config.mjs';
import { createPool, transaction } from './pool.mjs';

const migrationDirectory = new URL('./migrations/', import.meta.url);

export async function migrate(pool) {
  const files = (await readdir(migrationDirectory)).filter((file) => /^\d{3}_.+\.sql$/.test(file)).sort();
  return transaction(pool, async (client) => {
    await client.query('SELECT pg_advisory_xact_lock($1)', [7_538_012]);
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name text PRIMARY KEY, checksum text NOT NULL, run_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    const { rows } = await client.query('SELECT name, checksum FROM schema_migrations');
    const applied = new Map(rows.map(({ name, checksum }) => [name, checksum]));
    const ran = [];

    for (const file of files) {
      const sql = await readFile(new URL(file, migrationDirectory), 'utf8');
      const checksum = createHash('sha256').update(sql).digest('hex');
      if (applied.has(file)) {
        if (applied.get(file) !== checksum) throw new Error(`Applied migration ${file} does not match its checksum.`);
        continue;
      }
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (name, checksum) VALUES ($1, $2)', [file, checksum]);
      ran.push(file);
    }
    return ran;
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let pool;
  try {
    pool = createPool(readConfig());
    const ran = await migrate(pool);
    console.log(ran.length ? `Applied migrations: ${ran.join(', ')}` : 'PostgreSQL schema is current.');
  } catch (error) {
    console.error('PETAL migration failed.', error.code || error.name);
    process.exitCode = 1;
  } finally {
    await pool?.end();
  }
}

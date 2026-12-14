import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import { createApp } from './app.mjs';
import { readConfig } from './config.mjs';
import { createPool } from './db/pool.mjs';
import { createPostgresRepository } from './repositories/postgres.mjs';

let pool;
let store;

try {
  const config = readConfig();
  pool = createPool(config);
  pool.on('error', (error) => console.error('PostgreSQL connection interrupted.', error.code || error.name));
  await pool.query('SELECT 1 FROM schema_migrations LIMIT 1');
  const PgSession = connectPgSimple(session);
  store = new PgSession({ pool, tableName: 'user_sessions', createTableIfMissing: false });
  const app = createApp({ config, repository: createPostgresRepository(pool), sessionStore: store });
  const server = app.listen(config.port, config.host);
  server.on('listening', () => console.log(`PETAL listening on ${config.host}:${config.port}`));
  server.on('error', async (error) => {
    console.error('PETAL could not listen.', error.code || error.name);
    await store.close();
    await pool.end();
    process.exitCode = 1;
  });

  function stop() {
    server.close(async () => {
      await store.close();
      await pool.end();
    });
  }
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
} catch (error) {
  console.error('PETAL failed to start. Check configuration, PostgreSQL and migrations.', error.code || error.name);
  await store?.close();
  await pool?.end();
  process.exitCode = 1;
}

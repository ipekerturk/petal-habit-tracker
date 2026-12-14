import pg from 'pg';

export function createPool(config) {
  const database = new URL(config.databaseUrl);
  if (config.databaseSsl) {
    // URI options can override node-postgres's TLS object. An explicit TLS setting takes precedence.
    for (const option of ['ssl', 'sslmode', 'sslcert', 'sslkey', 'sslrootcert']) {
      database.searchParams.delete(option);
    }
  }

  return new pg.Pool({
    connectionString: database.href,
    ssl: config.databaseSsl ? { rejectUnauthorized: true } : undefined,
    max: 10,
    connectionTimeoutMillis: 5_000,
    statement_timeout: 12_000,
    idle_in_transaction_session_timeout: 15_000
  });
}

export async function transaction(pool, run, begin = 'BEGIN') {
  const client = await pool.connect();
  try {
    await client.query(begin);
    const result = await run(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // The original failure is the one the caller needs to handle.
    }
    throw error;
  } finally {
    client.release();
  }
}

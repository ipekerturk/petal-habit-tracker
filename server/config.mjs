const DAY_MS = 86_400_000;

export function readConfig(env = process.env) {
  const production = env.NODE_ENV === 'production';
  const port = Number(env.PORT || 8000);
  const host = env.HOST || '127.0.0.1';
  const origin = new URL(env.APP_ORIGIN || `http://127.0.0.1:${port}`);
  const sessionSecret = env.SESSION_SECRET;

  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Set a valid PORT.');
  if (origin.href !== origin.origin + '/' || !['http:', 'https:'].includes(origin.protocol) ||
      (production && origin.protocol !== 'https:')) {
    throw new Error('Set APP_ORIGIN to the application origin. Production requires HTTPS.');
  }
  if (!env.DATABASE_URL) throw new Error('Set DATABASE_URL before starting PETAL.');
  if (!sessionSecret || Buffer.byteLength(sessionSecret) < 32 || sessionSecret.startsWith('replace-')) {
    throw new Error('Set SESSION_SECRET to a random string of at least 32 bytes.');
  }

  const trustProxy = Number(env.TRUST_PROXY || 0);
  if (![0, 1].includes(trustProxy)) throw new Error('Set TRUST_PROXY to 0 or 1.');

  return {
    production, port, host, origin: origin.origin, trustProxy,
    databaseUrl: env.DATABASE_URL,
    databaseSsl: env.DATABASE_SSL === 'true',
    secureCookies: origin.protocol === 'https:',
    sessionSecret,
    sessionMaxAge: 7 * DAY_MS,
    bcryptCost: 12,
    authLimit: 20
  };
}

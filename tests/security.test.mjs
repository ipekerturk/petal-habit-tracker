import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import session from 'express-session';
import { createApp } from '../server/app.mjs';
import { readConfig } from '../server/config.mjs';
import { client, testConfig, testPassword } from './fixtures/api.mjs';
import { memoryRepository } from './fixtures/memory-repository.mjs';

test('HTTPS configuration sets a secure host-only cookie and HSTS', async () => {
  const app = createApp({
    config: { ...testConfig, trustProxy: 1, secureCookies: true, origin: 'https://petal.example.test' },
    repository: memoryRepository()
  });

  const response = await request(app).get('/api/auth/session').set('X-Forwarded-Proto', 'https').expect(200);
  const cookie = response.headers['set-cookie'][0];
  assert.match(cookie, /^__Host-petal\.sid=/);
  assert.match(cookie, /Path=\//);
  assert.match(cookie, /; Secure/);
  assert.match(cookie, /; HttpOnly/);
  assert.doesNotMatch(cookie, /Domain=/i);
  assert.match(response.headers['strict-transport-security'], /max-age=/);
  assert.equal(response.headers['cache-control'], 'no-store');
});

test('authentication attempts are rate limited', async () => {
  const app = createApp({ config: { ...testConfig, authLimit: 2 }, repository: memoryRepository() });
  const guest = client(app);
  await guest.session();
  for (let attempt = 0; attempt < 2; attempt++) {
    await guest.change('post', '/api/auth/login').send({ email: 'trial@example.test', password: testPassword }).expect(401);
  }
  await guest.change('post', '/api/auth/login').send({ email: 'trial@example.test', password: testPassword }).expect(429);
});

test('absolute expiration invalidates a session even if the cookie still exists', async () => {
  const store = new session.MemoryStore();
  const app = createApp({ config: testConfig, repository: memoryRepository(), sessionStore: store });
  const member = client(app);
  await member.register('expiration@example.test');
  const sessions = await new Promise((resolve, reject) => store.all((error, rows) => error ? reject(error) : resolve(rows)));
  const [id, saved] = Object.entries(sessions).find(([, value]) => value.userId);
  saved.signedInAt -= testConfig.sessionMaxAge + 1;
  await new Promise((resolve, reject) => store.set(id, saved, (error) => error ? reject(error) : resolve()));
  await member.browser.get('/api/habits').expect(401);
});

test('enforces bcrypt input limits and fails closed on unsafe production configuration', async () => {
  const app = createApp({ config: testConfig, repository: memoryRepository() });
  const guest = client(app);
  await guest.session();
  await guest.change('post', '/api/auth/register').send({
    email: 'long@example.test', displayName: 'Test', password: '🌿'.repeat(19)
  }).expect(400);

  const env = {
    DATABASE_URL: 'postgresql://localhost/petal',
    SESSION_SECRET: testConfig.sessionSecret,
    NODE_ENV: 'production'
  };
  assert.throws(() => readConfig(env), /requires HTTPS/);
  assert.throws(() => readConfig({ ...env, APP_ORIGIN: 'https://petal.example.test', SESSION_SECRET: 'short' }),
    /SESSION_SECRET/);
});

test('verified database TLS takes precedence over conflicting URI options', async () => {
  const { createPool } = await import('../server/db/pool.mjs');
  const pool = createPool({
    databaseUrl: 'postgresql://db.example.test/petal?sslmode=no-verify&application_name=petal',
    databaseSsl: true
  });
  try {
    assert.equal(pool.options.ssl.rejectUnauthorized, true);
    assert.equal(new URL(pool.options.connectionString).searchParams.has('sslmode'), false);
    assert.equal(new URL(pool.options.connectionString).searchParams.get('application_name'), 'petal');
  } finally {
    await pool.end();
  }
});

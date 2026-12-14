import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import { createApp } from '../server/app.mjs';
import { memoryRepository } from './fixtures/memory-repository.mjs';
import { client, exampleHabit, testConfig, testPassword } from './fixtures/api.mjs';

function setup(overrides = {}) {
  const repository = memoryRepository();
  const app = createApp({
    config: { ...testConfig, ...overrides }, repository, now: () => new Date('2026-12-14T12:00:00Z')
  });
  return { app, repository };
}

test('registers, hashes the password, rotates the session, logs out and signs back in', async () => {
  const { app, repository } = setup();
  const user = client(app);
  const email = 'member@example.test';
  const first = await user.session();
  const registered = await user.change('post', '/api/auth/register').send({
    email, displayName: 'Member', password: testPassword
  }).expect(201);
  assert.equal(registered.body.profile.email, email);
  assert.notEqual(first.headers['set-cookie'][0].split(';')[0], registered.headers['set-cookie'][0].split(';')[0]);
  assert.match(registered.headers['set-cookie'][0], /HttpOnly/i);
  assert.match(registered.headers['set-cookie'][0], /SameSite=Lax/i);
  assert.match((await repository.findLogin(email)).passwordHash, /^\$2[aby]\$/);
  assert.equal(registered.body.profile.passwordHash, undefined);
  await user.session();
  await user.change('post', '/api/auth/logout').expect(204);
  await user.browser.get('/api/habits').expect(401);
  await user.login(email);
  await user.browser.get('/api/profile').expect(200);
});

test('rejects invalid credentials, unknown sessions, CSRF failures, and malformed input', async () => {
  const { app } = setup();
  const guest = client(app);
  await guest.browser.get('/api/history').expect(401);
  await guest.browser.post('/api/auth/register').send({}).expect(403);
  await guest.session();
  await guest.change('post', '/api/auth/register').send({ email: 'invalid' }).expect(400);
  await guest.change('post', '/api/auth/login').send({
    email: 'unknown@example.test', password: 'not the password'
  }).expect(401);
  await guest.change('post', '/api/auth/register').set('Content-Type', 'application/json').send('{').expect(400);
  const user = client(app);
  await user.register('owner@example.test');
  await user.change('post', '/api/habits').set('Origin', 'http://other.example.test').send(exampleHabit).expect(403);
  await user.change('post', '/api/habits').send({ ...exampleHabit, name: ' ' }).expect(400);
  await user.change('post', '/api/habits').send({ ...exampleHabit, icon: 'unknown' }).expect(400);
  await user.browser.get('/api/not-present').expect(404);
});

test('supports habit CRUD, idempotent check-ins, measured progress, and archive history', async () => {
  const { app } = setup();
  const user = client(app);
  await user.register('habits@example.test');
  const created = await user.change('post', '/api/habits').send(exampleHabit).expect(201);
  const id = created.body.id;
  assert.equal(created.headers.location, `/api/habits/${id}`);
  await user.browser.get(`/api/habits/${id}`).expect(200);
  await user.change('put', `/api/habits/${id}`).send({ ...exampleHabit, name: 'Read every day' }).expect(200);
  const url = `/api/habits/${id}/completions/2026-12-14`;
  await user.change('put', url).send({ completed: true }).expect(200);
  await user.change('put', url).send({ completed: true }).expect(200);
  const progress = await user.browser.get('/api/progress?period=week').expect(200);
  assert.equal(progress.body.percentage, 100);
  assert.equal(progress.body.streaks[0].current, 1);
  assert.equal(progress.body.total, 1);
  await user.change('put', url).send({ completed: false }).expect(200);
  assert.deepEqual((await user.browser.get('/api/history')).body, {});
  await user.change('put', url).send({ completed: true }).expect(200);
  const archived = await user.change('delete', `/api/habits/${id}`).expect(200);
  const repeated = await user.change('delete', `/api/habits/${id}`).expect(200);
  assert.deepEqual(repeated.body, archived.body);
  await user.change('put', url).send({ completed: false }).expect(404);
  assert.deepEqual((await user.browser.get('/api/history')).body, { '2026-12-14': [id] });
  assert.equal((await user.browser.get('/api/habits')).body[0].archivedOn, '2026-12-14');
});

test('isolates accounts, preferences, habits, and history', async () => {
  const { app } = setup();
  const a = client(app);
  const b = client(app);
  await a.register('a@example.test');
  await b.register('b@example.test');
  const created = await a.change('post', '/api/habits').send(exampleHabit).expect(201);
  const path = `/api/habits/${created.body.id}`;
  await a.change('put', `${path}/completions/2026-12-14`).send({ completed: true }).expect(200);
  await b.browser.get(path).expect(404);
  await b.change('put', path).send(exampleHabit).expect(404);
  await b.change('delete', path).expect(404);
  await b.change('put', `${path}/completions/2026-12-14`).send({ completed: false }).expect(404);
  assert.deepEqual((await b.browser.get('/api/history')).body, {});
  assert.deepEqual((await b.browser.get('/api/habits')).body, []);
  await a.change('patch', '/api/profile').send({ displayName: 'A member' }).expect(200);
  await a.change('put', '/api/preferences').send({ theme: 'dark', timeZone: 'Europe/Istanbul', weekStartsOn: 0 }).expect(200);
  assert.equal((await a.browser.get('/api/profile')).body.profile.displayName, 'A member');
  assert.equal((await b.browser.get('/api/preferences')).body.theme, 'system');
});

test('serves browser assets with security headers and keeps backend files private', async () => {
  const { app } = setup();
  const response = await request(app).get('/').expect(200);
  assert.match(response.headers['content-security-policy'], /frame-ancestors 'none'/);
  assert.match(response.text, /PETAL/);
  await request(app).get('/.env').expect(404);
  await request(app).get('/server/config.mjs').expect(404);
  await request(app).get('/api/health').expect(200);
});

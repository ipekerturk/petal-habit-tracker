import request from 'supertest';

export const testConfig = {
  origin: 'http://127.0.0.1:8000',
  trustProxy: 0,
  secureCookies: false,
  sessionSecret: 'public-test-value-used-only-by-automated-tests',
  sessionMaxAge: 3_600_000,
  bcryptCost: 4,
  authLimit: 100
};

export const testPassword = 'A portfolio test passphrase';
export const exampleHabit = {
  name: 'Read', description: 'Read a chapter.', category: 'Learning', icon: 'book'
};

export function client(app) {
  const browser = request.agent(app);
  let token;

  return {
    browser,
    async session() {
      const response = await browser.get('/api/auth/session').expect(200);
      token = response.body.csrfToken;
      return response;
    },
    change(method, url) {
      return browser[method](url).set('Origin', testConfig.origin).set('X-CSRF-Token', token);
    },
    async register(email, options = {}) {
      await this.session();
      const response = await this.change('post', '/api/auth/register').send({
        email, displayName: 'PETAL tester', password: testPassword, timeZone: 'UTC', ...options
      }).expect(201);
      token = response.body.csrfToken;
      return response;
    },
    async login(email) {
      await this.session();
      const response = await this.change('post', '/api/auth/login').send({ email, password: testPassword }).expect(200);
      token = response.body.csrfToken;
      return response;
    }
  };
}

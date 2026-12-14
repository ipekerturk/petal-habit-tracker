import { createCsrfToken, destroySession, regenerateSession, saveSession } from '../middleware/session.mjs';

export function accountControllers(accounts, cookie) {
  async function signIn(req, res, account, status) {
    // The session ID and CSRF token belong to this authenticated session only.
    await regenerateSession(req);
    req.session.userId = account.profile.id;
    req.session.signedInAt = Date.now();
    const csrfToken = createCsrfToken(req);
    await saveSession(req);
    res.status(status).json({ authenticated: true, csrfToken, ...account });
  }

  return {
    async session(req, res) {
      const csrfToken = createCsrfToken(req);
      const account = req.session.userId ? await accounts.get(req.session.userId) : null;
      res.json({ authenticated: Boolean(account), csrfToken, ...account });
    },
    async register(req, res) {
      await signIn(req, res, await accounts.register(req.body), 201);
    },
    async login(req, res) {
      await signIn(req, res, await accounts.login(req.body), 200);
    },
    async logout(req, res) {
      await destroySession(req);
      res.clearCookie(cookie.name, cookie.options).status(204).end();
    },
    async profile(req, res) {
      res.json(await accounts.get(req.session.userId));
    },
    async updateProfile(req, res) {
      res.json(await accounts.updateProfile(req.session.userId, req.body));
    },
    async preferences(req, res) {
      const { preferences } = await accounts.get(req.session.userId);
      res.json(preferences);
    },
    async updatePreferences(req, res) {
      const { preferences } = await accounts.updatePreferences(req.session.userId, req.body);
      res.json(preferences);
    }
  };
}

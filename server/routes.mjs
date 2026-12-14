import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { notFound } from './errors.mjs';
import { csrfProtection, requireUser } from './middleware/session.mjs';

export function createRoutes({ accounts, habits, config, repository }) {
  const router = Router();
  const auth = Router();
  const protectedApi = Router();
  const csrf = csrfProtection(config.origin);
  const authLimitOptions = {
    windowMs: 15 * 60 * 1000,
    limit: config.authLimit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: { code: 'RATE_LIMITED', message: 'Too many attempts. Try again later.' } }
  };
  const registrationLimiter = rateLimit(authLimitOptions);
  const loginLimiter = rateLimit({ ...authLimitOptions, skipSuccessfulRequests: true });

  router.get('/health', async (_req, res) => {
    await repository.ping();
    res.json({ status: 'ok' });
  });
  auth.get('/session', accounts.session);
  auth.post('/register', registrationLimiter, csrf, accounts.register);
  auth.post('/login', loginLimiter, csrf, accounts.login);
  auth.post('/logout', requireUser, csrf, accounts.logout);
  router.use('/auth', auth);

  protectedApi.use(requireUser, csrf);
  protectedApi.get('/profile', accounts.profile);
  protectedApi.patch('/profile', accounts.updateProfile);
  protectedApi.get('/preferences', accounts.preferences);
  protectedApi.put('/preferences', accounts.updatePreferences);
  protectedApi.get('/habits', habits.list);
  protectedApi.post('/habits', habits.create);
  protectedApi.get('/habits/:id', habits.get);
  protectedApi.put('/habits/:id', habits.update);
  protectedApi.delete('/habits/:id', habits.archive);
  protectedApi.put('/habits/:id/completions/:date', habits.setCompletion);
  protectedApi.get('/history', habits.history);
  protectedApi.get('/progress', habits.progress);
  protectedApi.get('/workspace', habits.workspace);
  protectedApi.post('/import', habits.importHabits);
  protectedApi.use((_req, _res, next) => next(notFound('API endpoint')));
  router.use(protectedApi);
  return router;
}

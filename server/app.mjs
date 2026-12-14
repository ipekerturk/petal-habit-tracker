import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import express from 'express';
import session from 'express-session';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { accountControllers } from './controllers/accounts.mjs';
import { habitControllers } from './controllers/habits.mjs';
import { createRoutes } from './routes.mjs';
import { errorHandler } from './middleware/error-handler.mjs';
import { expireOldSession } from './middleware/session.mjs';
import { createAccountService } from './services/accounts.mjs';
import { createHabitService } from './services/habits.mjs';

const browserRoot = fileURLToPath(new URL('../', import.meta.url));

export function createApp({ config, repository, sessionStore, now, logger = console }) {
  const app = express();
  const cookie = {
    name: config.secureCookies ? '__Host-petal.sid' : 'petal.sid',
    options: { httpOnly: true, sameSite: 'lax', secure: config.secureCookies, path: '/' }
  };
  const accountService = createAccountService(repository, config.bcryptCost);
  const habitService = createHabitService(repository, accountService, now);

  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy || false);
  app.use(helmet({
    strictTransportSecurity: config.secureCookies ? undefined : false,
    contentSecurityPolicy: {
      directives: {
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
        upgradeInsecureRequests: config.secureCookies ? [] : null
      }
    }
  }));

  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use('/api', rateLimit({
    windowMs: 60 * 1000, limit: 300, standardHeaders: 'draft-8', legacyHeaders: false,
    message: { error: { code: 'RATE_LIMITED', message: 'Too many requests. Try again shortly.' } }
  }));
  app.use('/api/import', express.json({ limit: '256kb' }));
  app.use('/api', express.json({ limit: '48kb' }));
  app.use('/api', session({
    secret: config.sessionSecret,
    name: cookie.name,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: { ...cookie.options, maxAge: config.sessionMaxAge }
  }));
  app.use('/api', expireOldSession(config.sessionMaxAge));
  app.use('/api', createRoutes({
    repository, config,
    accounts: accountControllers(accountService, cookie),
    habits: habitControllers(habitService)
  }));

  // Only browser assets are public. The root also contains server files and configuration.
  for (const asset of ['index.html', 'style.css', 'script.js']) {
    app.get(asset === 'index.html' ? ['/', '/index.html'] : `/${asset}`, (_req, res) => {
      res.sendFile(join(browserRoot, asset));
    });
  }
  for (const directory of ['lib', 'assets']) {
    app.use(`/${directory}`, express.static(join(browserRoot, directory), { index: false, redirect: false }));
  }
  app.use(errorHandler({ logger }));
  return app;
}

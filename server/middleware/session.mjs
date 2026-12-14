import { randomBytes, timingSafeEqual } from 'node:crypto';
import { AppError } from '../errors.mjs';

export function createCsrfToken(req) {
  if (!req.session.csrfToken) req.session.csrfToken = randomBytes(32).toString('base64url');
  return req.session.csrfToken;
}

export function csrfProtection(origin) {
  return (req, _res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();

    const requestOrigin = req.get('origin');
    const token = req.get('x-csrf-token');
    const expected = req.session.csrfToken;
    const checkedToken = token && /^[\w-]{43}$/.test(token) && expected &&
      timingSafeEqual(Buffer.from(token), Buffer.from(expected));

    if ((requestOrigin && requestOrigin !== origin) || !checkedToken) {
      return next(new AppError(403, 'CSRF_CHECK_FAILED', 'The security check expired. Refresh the page and try again.'));
    }
    next();
  };
}

export function requireUser(req, _res, next) {
  if (!req.session.userId) return next(new AppError(401, 'SIGN_IN_REQUIRED', 'Sign in to continue.'));
  next();
}

export function expireOldSession(maxAge) {
  return async (req, _res, next) => {
    if (req.session.userId && (Date.now() - req.session.signedInAt >= maxAge || !req.session.signedInAt)) {
      await regenerateSession(req);
    }
    next();
  };
}

export function regenerateSession(req) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((error) => error ? reject(error) : resolve());
  });
}

export function saveSession(req) {
  return new Promise((resolve, reject) => {
    req.session.save((error) => error ? reject(error) : resolve());
  });
}

export function destroySession(req) {
  return new Promise((resolve, reject) => {
    req.session.destroy((error) => error ? reject(error) : resolve());
  });
}

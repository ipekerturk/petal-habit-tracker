import { AppError } from '../errors.mjs';

export function errorHandler({ logger = console } = {}) {
  return (error, _req, res, next) => {
    if (res.headersSent) return next(error);

    if (error instanceof AppError) {
      return res.status(error.status).json({ error: { code: error.code, message: error.message } });
    }
    if (error.type === 'entity.parse.failed') {
      return res.status(400).json({ error: { code: 'INVALID_JSON', message: 'Send a valid JSON request.' } });
    }
    if (error.type === 'entity.too.large') {
      return res.status(413).json({ error: { code: 'REQUEST_TOO_LARGE', message: 'This request is too large.' } });
    }
    if (error.status === 404) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Resource was not found.' } });
    }

    // Never print request bodies, database connection strings, or raw database errors.
    logger.error('PETAL request failed', { type: error.name || 'Error', code: error.code || 'UNKNOWN' });
    res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'PETAL could not complete this request.' } });
  };
}

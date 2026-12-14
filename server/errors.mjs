export class AppError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function badInput(message) {
  return new AppError(400, 'INVALID_INPUT', message);
}

export function notFound(resource) {
  return new AppError(404, 'NOT_FOUND', `${resource} was not found.`);
}

let csrfToken;

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function api(path, { method = 'GET', body } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (method !== 'GET' && csrfToken) headers['X-CSRF-Token'] = csrfToken;

  let response;
  try {
    response = await fetch(`/api${path}`, {
      method, headers, credentials: 'same-origin',
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(12_000)
    });
  } catch {
    throw new ApiError('PETAL could not reach the server. Check the connection and try again.');
  }
  if (response.status === 204) return null;

  let data;
  try {
    data = await response.json();
  } catch {
    throw new ApiError('PETAL received an unexpected reply. Check that the application server is running.', response.status);
  }
  if (!response.ok) throw new ApiError(data.error?.message || 'PETAL could not complete this action.', response.status);
  if (data.csrfToken) csrfToken = data.csrfToken;
  return data;
}

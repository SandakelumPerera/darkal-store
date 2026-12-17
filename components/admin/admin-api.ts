export class AdminRequestError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly details?: Record<string, unknown>;

  constructor(message: string, status: number, code?: string, details?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function adminRequest<Response = unknown>(
  url: string,
  options: RequestInit,
  fallbackError = 'Something went wrong.',
): Promise<Response> {
  const response = await fetch(url, options);
  const body = response.status === 204
    ? undefined
    : (await response.json().catch(() => undefined)) as (Response & { error?: string; code?: string; details?: Record<string, unknown> }) | undefined;
  if (!response.ok) throw new AdminRequestError(body?.error ?? fallbackError, response.status, body?.code, body?.details);
  if (response.status !== 204 && body === undefined) throw new AdminRequestError(fallbackError, response.status);
  return body as Response;
}

export function getAdminSession(signal?: AbortSignal) {
  return adminRequest<{ authenticated: boolean }>('/api/admin/session', { cache: 'no-store', signal });
}

export function deleteAdminSession() {
  return adminRequest('/api/admin/login', { method: 'DELETE' });
}

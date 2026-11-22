export class AdminRequestError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function adminRequest<Response = unknown>(
  url: string,
  options: RequestInit,
  fallbackError = 'Something went wrong.',
): Promise<Response> {
  const response = await fetch(url, options);
  const body: Response & { error?: string; code?: string } = await response.json();
  if (!response.ok) throw new AdminRequestError(body.error ?? fallbackError, response.status, body.code);
  return body;
}

export function getAdminSession(signal?: AbortSignal) {
  return adminRequest<{ authenticated: boolean }>('/api/admin/session', { cache: 'no-store', signal });
}

export function deleteAdminSession() {
  return adminRequest('/api/admin/login', { method: 'DELETE' });
}

export async function adminRequest<Response = unknown>(
  url: string,
  options: RequestInit,
  fallbackError = 'Something went wrong.',
): Promise<Response> {
  const response = await fetch(url, options);
  const body: Response & { error?: string } = await response.json();
  if (!response.ok) throw new Error(body.error ?? fallbackError);
  return body;
}

export function getAdminSession(signal?: AbortSignal) {
  return adminRequest<{ authenticated: boolean }>('/api/admin/session', { cache: 'no-store', signal });
}

export function deleteAdminSession() {
  return adminRequest('/api/admin/login', { method: 'DELETE' });
}

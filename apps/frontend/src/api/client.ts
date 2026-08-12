/**
 * Centralised API client.
 *
 * Automatically attaches the JWT Bearer token to all requests.
 * Returns typed responses or throws typed errors.
 */

export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:4000";

interface ApiError {
  error: string;
  message?: string;
  status: number;
}

function getToken(): string | null {
  return localStorage.getItem("auth_token");
}

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const url = path.startsWith("http") ? path : `${API_URL}${path}`;
  const resp = await fetch(url, { ...options, headers });

  if (!resp.ok) {
    const body = await resp.json().catch(() => ({})) as Record<string, unknown>;
    const err: ApiError = {
      error: (body.error as string) || "UNKNOWN_ERROR",
      message: (body.message as string) || `HTTP ${resp.status}`,
      status: resp.status,
    };
    throw err;
  }

  return resp.json() as Promise<T>;
}

export const api = {
  get: <T>(path: string) => apiRequest<T>(path),
  post: <T>(path: string, body?: unknown) =>
    apiRequest<T>(path, { method: "POST", body: JSON.stringify(body) }),
};

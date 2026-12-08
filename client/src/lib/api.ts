import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? '/api',
  withCredentials: true,
});

export interface ApiErrorBody {
  error: { message: string; code?: string; details?: Record<string, string> };
}

/** Readable message + field errors from any API failure. */
export function getApiError(err: unknown): { message: string; fields: Record<string, string> } {
  if (axios.isAxiosError<ApiErrorBody>(err)) {
    const body = err.response?.data?.error;
    if (body) return { message: body.message, fields: body.details ?? {} };
    if (!err.response) return { message: "Can't reach mysoovup. Check your connection and try again.", fields: {} };
  }
  return { message: 'Something went wrong. Try again.', fields: {} };
}

// When the 15-minute access token expires, refresh it once and retry the request.
let refreshing: Promise<void> | null = null;

api.interceptors.response.use(undefined, async (error: AxiosError<ApiErrorBody>) => {
  const original = error.config as (InternalAxiosRequestConfig & { _retried?: boolean }) | undefined;
  const expired = error.response?.status === 401 && error.response.data?.error?.code === 'TOKEN_EXPIRED';

  if (!original || original._retried || !expired) throw error;
  original._retried = true;

  refreshing ??= api
    .post('/auth/refresh')
    .then(() => undefined)
    .finally(() => {
      refreshing = null;
    });

  await refreshing;
  return api(original);
});

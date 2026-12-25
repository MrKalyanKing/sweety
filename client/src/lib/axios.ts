import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { API_BASE_URL } from '../config/environment';
import type { AuthSession } from '../features/authentication/schemas/authSchema';
export const api = axios.create({ baseURL: API_BASE_URL, withCredentials: true, timeout: 15000 });
const authClient = axios.create({ baseURL: API_BASE_URL, withCredentials: true, timeout: 15000 });
let token: string | null = null;
let onSession: (session: AuthSession | null) => void = () => {};
let refreshPending: Promise<AuthSession> | null = null;
// A request from an earlier login must not replace the active session.
let sessionGeneration = 0;
export function setSessionListener(listener: typeof onSession) {
  onSession = listener;
  return () => {
    if (onSession === listener) onSession = () => {};
  };
}
export function applySession(session: AuthSession | null) {
  sessionGeneration++;
  token = session?.accessToken ?? null;
  onSession(session);
}
export function refreshSession() {
  // Multiple failed API requests share one refresh to avoid token rotation races.
  if (refreshPending) return refreshPending;
  const refreshGeneration = sessionGeneration;
  refreshPending = authClient
    .post<AuthSession>('/auth/refresh')
    .then(({ data }) => {
      if (refreshGeneration !== sessionGeneration) throw new Error('Session changed.');
      token = data.accessToken;
      onSession(data);
      return data;
    })
    .catch((error) => {
      if (refreshGeneration === sessionGeneration) {
        token = null;
        onSession(null);
      }
      throw error;
    })
    .finally(() => {
      refreshPending = null;
    });
  return refreshPending;
}
api.interceptors.request.use((config) => {
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
type RetryConfig = InternalAxiosRequestConfig & { retried?: boolean };
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const config = error.config as RetryConfig | undefined;
    if (
      error.response?.status !== 401 ||
      !config ||
      config.retried ||
      config.url?.startsWith('/auth/')
    )
      throw error;
    config.retried = true;
    await refreshSession();
    return api(config);
  }
);
export function apiErrorMessage(error: unknown) {
  if (axios.isAxiosError<{ message?: string }>(error))
    return (
      error.response?.data?.message ||
      (error.code === 'ECONNABORTED'
        ? 'The request timed out. Try again.'
        : 'Could not complete the request. Try again.')
    );
  return error instanceof Error ? error.message : 'Something went wrong.';
}

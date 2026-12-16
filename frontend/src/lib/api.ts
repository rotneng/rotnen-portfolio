import axios, { AxiosError, type AxiosRequestConfig } from 'axios';

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'https://rotnen-portfolio.onrender.com/api/v1'
).replace(/\/+$/, '');

const GET_CACHE_TTL_MS = 45_000;
const TOKEN_STORAGE_KEY = 'portfolio_admin_access_token';

interface CacheEntry<T> {
  expiresAt: number;
  data: T;
}

const responseCache = new Map<string, CacheEntry<unknown>>();
const inFlightRequests = new Map<string, Promise<unknown>>();
let authGeneration = 0;
let unauthorizedHandler: (() => void) | null = null;

export function getAuthToken(): string | null {
  try {
    return window.sessionStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string): void {
  try {
    window.sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore storage quota/privacy errors
  }
  authGeneration += 1;
  clearApiCache();
}

export function clearAuthToken(): void {
  try {
    window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  authGeneration += 1;
  clearApiCache();
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20_000,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = getAuthToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

function buildCacheKey(url: string, params?: Record<string, unknown>): string {
  const prefix = `g${authGeneration}:`;
  if (!params) return `${prefix}${url}`;
  const entries = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .sort(([a], [b]) => a.localeCompare(b));
  if (entries.length === 0) return `${prefix}${url}`;
  const search = new URLSearchParams(entries.map(([k, v]) => [k, String(v)])).toString();
  return `${prefix}${url}?${search}`;
}

export function clearApiCache(): void {
  responseCache.clear();
}

export async function cachedGet<T>(
  url: string,
  config?: AxiosRequestConfig,
): Promise<T> {
  const key = buildCacheKey(url, config?.params as Record<string, unknown> | undefined);
  const cached = responseCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data as T;
  }

  const existing = inFlightRequests.get(key);
  if (existing) {
    return existing as Promise<T>;
  }

  const requestPromise = apiClient
    .get<T>(url, config)
    .then((response) => {
      responseCache.set(key, {
        expiresAt: Date.now() + GET_CACHE_TTL_MS,
        data: response.data,
      });
      return response.data;
    })
    .finally(() => {
      inFlightRequests.delete(key);
    });

  inFlightRequests.set(key, requestPromise);
  return requestPromise;
}

apiClient.interceptors.response.use(
  (response) => {
    const method = response.config.method?.toLowerCase();
    if (method && method !== 'get') {
      clearApiCache();
    }
    return response;
  },
  (error: unknown) => {
    if (axios.isAxiosError(error)) {
      const status = error.response?.status;
      const requestUrl = error.config?.url || '';
      const isLoginRequest = requestUrl.includes('/auth/login');
      if (status === 401 && !isLoginRequest && getAuthToken()) {
        clearAuthToken();
        unauthorizedHandler?.();
      }
    }
    return Promise.reject(error);
  },
);

export function getApiErrorMessage(error: unknown, fallback = 'Something went wrong.'): string {
  if (axios.isAxiosError(error)) {
    const axiosError = error as AxiosError<{ detail?: string | Array<{ msg?: string }> }>;
    const detail = axiosError.response?.data?.detail;
    if (typeof detail === 'string' && detail.trim()) {
      return detail;
    }
    if (Array.isArray(detail) && detail.length > 0 && detail[0]?.msg) {
      return detail[0].msg;
    }
    if (axiosError.response?.status === 429) {
      return 'Too many attempts. Please wait a minute and try again.';
    }
    if (!axiosError.response) {
      return 'Unable to reach the server. Please check your connection and try again.';
    }
  }
  return fallback;
}

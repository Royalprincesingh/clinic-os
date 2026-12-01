import axios, { type AxiosError, type AxiosRequestConfig, type InternalAxiosRequestConfig } from 'axios';
import type { ApiError, ApiResponse, PaginationMeta } from '@clinic-os/shared-types';
import { useAuthStore } from '@/stores/authStore';

import {API_BASE_URL} from './apiBase';
export {API_BASE_URL};

export class ApiClientError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly issues?: Record<string, string[]>;

  constructor(message: string, statusCode = 500, code = 'API_ERROR', issues?: Record<string, string[]>) {
    super(message);
    this.name = 'ApiClientError';
    this.statusCode = statusCode;
    this.code = code;
    this.issues = issues;
  }
}

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 20000,
  headers: {
    'Content-Type': 'application/json'
  }
});

let refreshPromise: Promise<string | null> | null = null;

api.interceptors.request.use((config) => {
  const { accessToken, user, csrfToken } = useAuthStore.getState();

  const resolvedClinicId = user?.clinicId ?? user?.tenantId;
  const resolvedBranchId = user?.branchId;

  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  if (resolvedClinicId) {
    config.headers['x-clinic-id'] = resolvedClinicId;
    config.headers['x-tenant-id'] = resolvedClinicId;
  }
  if (resolvedBranchId) {
    config.headers['x-branch-id'] = resolvedBranchId;
  }
  if (csrfToken && config.method && !['get', 'head', 'options'].includes(config.method.toLowerCase())) {
    config.headers['x-csrf-token'] = csrfToken;
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiError>) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined;
    const status = error.response?.status;

    if (
      status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/auth/login') &&
      !originalRequest.url?.includes('/auth/refresh')
    ) {
      originalRequest._retry = true;
      if (!refreshPromise) {
        refreshPromise = useAuthStore
          .getState()
          .refresh()
          .finally(() => {
            refreshPromise = null;
          });
      }

      const nextToken = await refreshPromise;
      if (nextToken) {
        originalRequest.headers.Authorization = `Bearer ${nextToken}`;
        return api(originalRequest);
      }
    }

    let payload = error.response?.data;
    if (typeof Blob !== 'undefined' && payload instanceof Blob) {
      try { payload=JSON.parse(await payload.text()) as ApiError; } catch { payload=undefined; }
    }
    const message = !error.response ? (error.code==='ECONNABORTED'?'The API timed out. Please retry.':'Cannot reach Clinic OS API. Check the backend connection and try again.') : payload?.message ?? error.message ?? 'Something went wrong. Please try again.';
    return Promise.reject(
      new ApiClientError(
        message,
        status ?? 0,
        payload?.code ?? (!error.response?'NETWORK_ERROR':'REQUEST_FAILED'),
        payload?.issues
      )
    );
  }
);

export function extractErrorMessage(error: unknown, fallback = 'Unable to complete the request'): string {
  if (error instanceof ApiClientError) return error.message;
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as Partial<ApiError> | undefined;
    return data?.message ?? (!error.response?'Cannot reach Clinic OS API. Check the backend connection and try again.':error.message) ?? fallback;
  }
  if (error instanceof Error) return error.message;
  return fallback;
}

export async function apiGet<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
  const response = await api.get<ApiResponse<T>>(url, config);
  return response.data.data;
}

export async function apiGetPaginated<T>(
  url: string,
  config?: AxiosRequestConfig
): Promise<{ items: T[]; meta?: PaginationMeta }> {
  const response = await api.get<ApiResponse<T[]>>(url, config);
  const rawData = response.data.data;
  const items = Array.isArray(rawData) ? rawData : [];
  return {
    items,
    meta: response.data.meta
  };
}

export async function apiPost<T, B = unknown>(
  url: string,
  body?: B,
  config?: AxiosRequestConfig
): Promise<T> {
  const response = await api.post<ApiResponse<T>>(url, body, config);
  return response.data.data;
}

export async function apiPatch<T, B = unknown>(
  url: string,
  body?: B,
  config?: AxiosRequestConfig
): Promise<T> {
  const response = await api.patch<ApiResponse<T>>(url, body, config);
  return response.data.data;
}

export async function apiPut<T, B = unknown>(
  url: string,
  body?: B,
  config?: AxiosRequestConfig
): Promise<T> {
  const response = await api.put<ApiResponse<T>>(url, body, config);
  return response.data.data;
}

export async function apiDelete<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
  const response = await api.delete<ApiResponse<T>>(url, config);
  return response.data.data;
}

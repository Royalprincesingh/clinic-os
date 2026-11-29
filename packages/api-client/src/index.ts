import axios, { type AxiosInstance, type AxiosRequestConfig } from 'axios';
import type { ApiResponse, DashboardSummary, PatientSummary } from '@clinic-os/shared-types';

export interface ApiClientOptions {
  baseURL: string;
  getToken?: () => string | null;
  getTenantId?: () => string | null;
  getBranchId?: () => string | null;
}

export class ClinicOsApiClient {
  public readonly http: AxiosInstance;

  constructor(options: ApiClientOptions) {
    this.http = axios.create({
      baseURL: options.baseURL,
      withCredentials: true,
      timeout: 15000,
      headers: {
        'Content-Type': 'application/json'
      }
    });

    this.http.interceptors.request.use((config) => {
      const token = options.getToken?.();
      const tenantId = options.getTenantId?.();
      const branchId = options.getBranchId?.();

      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      if (tenantId) {
        config.headers['x-clinic-id'] = tenantId;
      }
      if (branchId) {
        config.headers['x-branch-id'] = branchId;
      }
      return config;
    });
  }

  async get<T>(url: string, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    const response = await this.http.get<ApiResponse<T>>(url, config);
    return response.data;
  }

  async post<T, B = unknown>(url: string, body?: B, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    const response = await this.http.post<ApiResponse<T>>(url, body, config);
    return response.data;
  }

  async patch<T, B = unknown>(url: string, body?: B, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    const response = await this.http.patch<ApiResponse<T>>(url, body, config);
    return response.data;
  }

  async delete<T>(url: string, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    const response = await this.http.delete<ApiResponse<T>>(url, config);
    return response.data;
  }

  getDashboardSummary(): Promise<ApiResponse<DashboardSummary>> {
    return this.get<DashboardSummary>('/dashboard');
  }

  listPatients(search?: string): Promise<ApiResponse<PatientSummary[]>> {
    return this.get<PatientSummary[]>('/patients', { params: { search } });
  }
}

export function createApiClient(options: ApiClientOptions): ClinicOsApiClient {
  return new ClinicOsApiClient(options);
}

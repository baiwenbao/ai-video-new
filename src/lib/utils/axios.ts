/**
 * Unified Axios instance with interceptors for API requests
 * Provides automatic auth token injection and standardized response format
 * 
 * Usage:
 * ```typescript
 * import { axiosInstance } from '@/lib/utils/axios';
 * 
 * // Make API requests with standardized response format
 * const response = await axiosInstance.get<ApiResponse<UserData>>('/users/profile');
 * if (response.success) {
 *   console.log('User data:', response.data);
 * } else {
 *   console.error('Error:', response.error);
 * }
 * ```
 */
import axios, { type AxiosInstance, type AxiosRequestConfig } from 'axios';

/**
 * Standardized API response format
 * Ensures consistent error/success handling across all API calls
 * 
 * @template T - Type of the response data
 */
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  errors?: Record<string, string>;
}

// Create axios instance
const baseInstance = axios.create({
  baseURL: '/api',
  timeout: 120000, // 2 minutes for LLM operations
});

// Request interceptor: inject auth token if available
baseInstance.interceptors.request.use(
  (config) => {
    if (typeof window !== 'undefined') {
      const token = window.localStorage?.getItem('token');
      if (token) {
        (config.headers as unknown as Record<string, string>).Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor: unwrap data and normalize errors
baseInstance.interceptors.response.use(
  (response) => {
    const data = response?.data;
    if (data && typeof data === 'object' && data.success) {
      return response;
    }
    return Promise.reject(new Error(data?.error || 'Unexpected response format')) as never;
  },
  (error) => {
    // Normalize common HTTP errors on the client
    if (error?.response) {
      const status = error.response.status;
      // 401 Unauthorized -> redirect to login
      if (status === 401) {
        if (typeof window !== 'undefined') {
          window.location.href = '/login';
        }
      }
      // 403 Forbidden -> could show a message or redirect
      if (status === 403) {
        if (typeof window !== 'undefined') {
          window.location.href = '/403';
        }
      }
      // 500+ server errors - let caller handle by rejecting with error
    }
    return Promise.reject(error);
  }
);

// Typed axios instance - responses are unwrapped by interceptor (response.data)
export const axiosInstance = baseInstance as AxiosInstance & {
  get<T = unknown>(url: string, config?: AxiosRequestConfig): Promise<ApiResponse<T>>;
  post<T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<ApiResponse<T>>;
  put<T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<ApiResponse<T>>;
  patch<T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<ApiResponse<T>>;
  delete<T = unknown>(url: string, config?: AxiosRequestConfig): Promise<ApiResponse<T>>;
};
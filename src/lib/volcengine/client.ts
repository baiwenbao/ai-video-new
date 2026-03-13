import axios, { AxiosInstance, AxiosRequestConfig } from 'axios';


const VOLCENGINE_BASE_URL = 'https://ark.cn-beijing.volces.com/api/v3';

const getApiKey = () => {
  const key = process.env.VOLCENGINE_API_KEY;
  if (!key) {
    throw new Error('VOLCENGINE_API_KEY 环境变量未设置');
  }
  return key;
};

let client: AxiosInstance | null = null;

const getClient = (): AxiosInstance => {
  if (!client) {
    client = axios.create({
      baseURL: VOLCENGINE_BASE_URL,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${getApiKey()}`,
      },
      timeout: 60000,
    });

    client.interceptors.request.use(
      (config) => {
        console.log(`[Volcengine] 请求: ${config.method?.toUpperCase()} ${config.url}`);
        return config;
      },
      (error) => Promise.reject(error)
    );

    client.interceptors.response.use(
      (response) => response,
      (error) => {
        console.error('[Volcengine] 请求失败:', error.response?.data || error.message);
        return Promise.reject(error);
      }
    );
  }
  return client;
};

export const volcengineClient = {
  get: <T = unknown>(url: string, config?: AxiosRequestConfig<T>) => getClient().get<T>(url, config),
  post: <T = unknown, D = unknown>(url: string, data?: D, config?: AxiosRequestConfig<T>) => getClient().post<T>(url, data, config),
  put: <T = unknown, D = unknown>(url: string, data?: D, config?: AxiosRequestConfig<T>) => getClient().put<T>(url, data, config),
  delete: <T = unknown>(url: string, config?: AxiosRequestConfig<T>) => getClient().delete<T>(url, config),
};

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  // Batch operation errors per item (id -> error message)
  errors?: Record<string, string>;
}

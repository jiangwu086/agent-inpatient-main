import axios, { AxiosError, type AxiosRequestConfig, type AxiosResponse, type Method } from 'axios';
import { message } from 'antd';
import { useAuthStore } from '@/stores/auth';
import { ApiError, ErrorCode, describeErrorCode } from './errors';
import { newIdempotencyKey } from './idempotency';
import type { Result } from './types';

const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';
const BASE_URL = import.meta.env.VITE_API_BASE || '/';

export const useMock = USE_MOCK;

export const http = axios.create({
  baseURL: BASE_URL,
  timeout: 30000,
  withCredentials: false,
});

http.interceptors.request.use((cfg) => {
  const token = useAuthStore.getState().token;
  cfg.headers = cfg.headers ?? {};
  if (token && !cfg.headers['Authorization']) {
    cfg.headers['Authorization'] = `Bearer ${token}`;
  }
  const m = String(cfg.method || 'get').toLowerCase();
  if (['post', 'put', 'delete', 'patch'].includes(m)) {
    if (!cfg.headers['Idempotency-Key']) {
      cfg.headers['Idempotency-Key'] = newIdempotencyKey();
    }
  }
  return cfg;
});

let redirectingTo401 = false;

http.interceptors.response.use(
  (res: AxiosResponse) => {
    // 后端统一 Result 包装
    const body = res.data as Result<unknown> | undefined;
    // 文件 / blob 流量直接放行
    if (res.config.responseType === 'blob' || res.config.responseType === 'arraybuffer') {
      return res as unknown as AxiosResponse;
    }
    if (body && typeof body === 'object' && 'code' in body) {
      if (body.code === ErrorCode.OK || body.code === ErrorCode.IDEMPOTENT_REPLAY) {
        // unwrap data 直接给业务
        res.data = body.data;
        return res;
      }
      // 业务错误
      const err = new ApiError({ code: body.code, message: body.message, traceId: body.traceId });
      if (body.code === ErrorCode.UNAUTHORIZED) {
        handleUnauthorized();
      } else if (body.code === ErrorCode.FORBIDDEN) {
        message.error(err.message || '权限不足');
      } else {
        // 业务错误默认 toast，调用方可 catch 后自行处理
        message.error(err.message || describeErrorCode(body.code));
      }
      return Promise.reject(err);
    }
    return res;
  },
  (err: AxiosError<Result<unknown>>) => {
    if (axios.isCancel(err)) return Promise.reject(err);
    const status = err.response?.status;
    const body = err.response?.data;
    const code = body?.code ?? 0;
    const msg = body?.message ?? err.message;

    if (status === 401 || code === ErrorCode.UNAUTHORIZED) {
      handleUnauthorized();
      return Promise.reject(new ApiError({ code: ErrorCode.UNAUTHORIZED, message: msg, traceId: body?.traceId }));
    }
    if (status === 403 || code === ErrorCode.FORBIDDEN) {
      message.error(msg || '权限不足');
      return Promise.reject(new ApiError({ code: ErrorCode.FORBIDDEN, message: msg, traceId: body?.traceId }));
    }
    if (status === 404) {
      return Promise.reject(new ApiError({ code: ErrorCode.NOT_FOUND, message: msg, traceId: body?.traceId }));
    }
    if (status && status >= 500) {
      message.error('服务器错误，请联系管理员');
    } else if (!err.response) {
      message.error('网络异常，请检查连接');
    }
    return Promise.reject(new ApiError({ code: code || ErrorCode.SYSTEM, message: msg, traceId: body?.traceId }));
  },
);

function handleUnauthorized() {
  if (redirectingTo401) return;
  redirectingTo401 = true;
  try {
    useAuthStore.getState().logout({ silent: true });
  } catch { /* noop */ }
  if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
    const ret = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.href = `/login?return=${ret}`;
  }
  setTimeout(() => { redirectingTo401 = false; }, 500);
}

/**
 * 简化的 GET / POST helpers - 自动解包 Result.data
 */
export async function apiRequest<T>(config: AxiosRequestConfig): Promise<T> {
  const res = await http.request<unknown, AxiosResponse<T>>(config);
  return res.data as T;
}

export const api = {
  get<T>(url: string, config?: AxiosRequestConfig) {
    return apiRequest<T>({ ...config, method: 'GET', url });
  },
  post<T>(url: string, data?: unknown, config?: AxiosRequestConfig) {
    return apiRequest<T>({ ...config, method: 'POST', url, data });
  },
  put<T>(url: string, data?: unknown, config?: AxiosRequestConfig) {
    return apiRequest<T>({ ...config, method: 'PUT', url, data });
  },
  patch<T>(url: string, data?: unknown, config?: AxiosRequestConfig) {
    return apiRequest<T>({ ...config, method: 'PATCH', url, data });
  },
  delete<T>(url: string, config?: AxiosRequestConfig) {
    return apiRequest<T>({ ...config, method: 'DELETE', url });
  },
  request<T>(method: Method, url: string, config?: AxiosRequestConfig) {
    return apiRequest<T>({ ...config, method, url });
  },
};

/**
 * 业务包装：根据 VITE_USE_MOCK 决定走真接口还是 mock。
 *
 * L2-L16 阶段每个模块的 api.ts 都用 call(path, opts, mockFn) 实现"两态切换"，
 * 不破坏现有 mock 页面，又能逐模块联调。
 */
export async function call<T>(
  path: string,
  opts?: AxiosRequestConfig,
  mockFn?: () => T | Promise<T>,
): Promise<T> {
  if (useMock && mockFn) {
    return await Promise.resolve(mockFn());
  }
  return await apiRequest<T>({ ...opts, url: path, method: opts?.method ?? 'GET' });
}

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

/**
 * 全局 null → 空值 标准化：递归把对象/数组里的 `null` 替换成 `''`（针对字符串语义场景）。
 *
 * 目的：后端数据库字段缺失时 Jackson 默认 drop null，前端拿到 undefined，
 * 一旦调用 .startsWith / .substring / .charAt 等就崩。
 * 在 axios 响应层统一兜底，**所有页面** 都不用再写 `?? ''`。
 *
 * 注意：
 *   - 只把 null/undefined 转为 ''（不影响 0 / false / 真空字符串）
 *   - 数组里的 null 保留为 null（避免 .map((x) => x.foo) 误中）
 *   - 嵌套对象递归处理，最深 8 层（防止循环引用爆栈）
 */
function nullsafe(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return '';
  if (depth >= 8) return value;
  if (Array.isArray(value)) {
    return value.map((v) => (v === null || v === undefined ? v : nullsafe(v, depth + 1)));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(value as object)) {
      const v = (value as Record<string, unknown>)[k];
      if (v === null || v === undefined) {
        // 字符串-like 字段名常见后缀 → 转 ''；其他保持 null（前端用 ?? 兜底）
        if (/(Name|Code|Description|Url|Path|Title|Label|Message|Phone|Email|Type|Status|Color|Avatar|Reason|Note|Remark|Date|At|Time|Id|Mrn|HzNo|StaffNo|Provider)$/i.test(k)) {
          out[k] = '';
        } else {
          out[k] = v;
        }
      } else {
        out[k] = nullsafe(v, depth + 1);
      }
    }
    return out;
  }
  return value;
}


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
        // unwrap data + 把 null 字符串字段统一兜成 ''
        res.data = nullsafe(body.data);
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
 * GET 请求做幂等自动重试（最多 2 次，指数退避 200/500ms），写操作不重试避免重复提交。
 */
export async function apiRequest<T>(config: AxiosRequestConfig): Promise<T> {
  const method = String(config.method ?? 'GET').toUpperCase();
  const safe = method === 'GET' || method === 'HEAD';
  const maxAttempts = safe ? 3 : 1;
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await http.request<unknown, AxiosResponse<T>>(config);
      return res.data as T;
    } catch (e) {
      lastErr = e;
      // 只在网络错误 / 5xx 时重试，业务错误（4xx / code != 0）直接抛
      const ae = e as AxiosError;
      const status = ae.response?.status;
      const retryable = !ae.response || (status !== undefined && status >= 500 && status < 600);
      if (!safe || !retryable || attempt === maxAttempts) break;
      const delay = attempt * 200 + Math.random() * 100;
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  throw lastErr;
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

function allowMockPath(path: string): boolean {
  return path.startsWith('/api/v1/his/')
    || path.includes('/mock-his')
    || path.includes('/_ppi-push-his');
}

export async function call<T>(
  path: string,
  opts?: AxiosRequestConfig,
  mockFn?: () => T | Promise<T>,
): Promise<T> {
  if (useMock && mockFn) {
    if (!allowMockPath(path)) {
      throw new ApiError({
        code: ErrorCode.BUSINESS,
        message: '除 HIS 外，平台内部接口不允许使用前端 mock 数据',
      });
    }
    return await Promise.resolve(mockFn());
  }
  return await apiRequest<T>({ ...opts, url: path, method: opts?.method ?? 'GET' });
}

/**
 * 列表接口包装：后端统一分页 PageResult { items, total, ... }，
 * 但历史前端把 list() 当成 Item[] 用，导致 data.filter / data.map 崩。
 * 这里统一拆包：拿到对象就取 items，已经是数组就直接返回。
 */
export async function callList<T>(
  path: string,
  opts?: AxiosRequestConfig,
  mockFn?: () => T[] | Promise<T[]>,
): Promise<T[]> {
  const r = await call<unknown>(path, opts, mockFn as never);
  if (Array.isArray(r)) return r as T[];
  if (r && typeof r === 'object' && Array.isArray((r as { items?: unknown }).items)) {
    return (r as { items: T[] }).items;
  }
  return [];
}

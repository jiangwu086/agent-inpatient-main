import { http } from './client';
import type { AxiosProgressEvent } from 'axios';

export interface UploadOptions {
  field?: string;
  extra?: Record<string, string | Blob>;
  onProgress?: (percent: number, event: AxiosProgressEvent) => void;
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

/**
 * multipart/form-data 上传封装。
 * 默认 file 字段为 "file"，可通过 opts.field 改写。
 */
export async function uploadFile<T = unknown>(
  url: string,
  file: File | Blob,
  opts: UploadOptions = {},
): Promise<T> {
  const form = new FormData();
  form.append(opts.field ?? 'file', file, (file as File).name ?? 'blob');
  if (opts.extra) {
    for (const [k, v] of Object.entries(opts.extra)) {
      form.append(k, v as string);
    }
  }
  const res = await http.request<T>({
    url,
    method: 'POST',
    data: form,
    signal: opts.signal,
    headers: { 'Content-Type': 'multipart/form-data', ...(opts.headers ?? {}) },
    onUploadProgress: (e) => {
      if (!opts.onProgress) return;
      const total = e.total ?? 0;
      const percent = total > 0 ? Math.min(100, Math.round((e.loaded * 100) / total)) : 0;
      opts.onProgress(percent, e);
    },
  });
  return res.data as T;
}

import { http } from './client';
import type { AxiosRequestConfig } from 'axios';

/**
 * 直接下载二进制（blob），并触发浏览器下载。
 */
export async function downloadBlob(
  url: string,
  filename?: string,
  config?: AxiosRequestConfig,
): Promise<void> {
  const res = await http.request<Blob>({
    url,
    method: 'GET',
    responseType: 'blob',
    ...config,
  });
  const blob = res.data;
  const cd = (res.headers['content-disposition'] || res.headers['Content-Disposition']) as string | undefined;
  const fname = filename ?? parseFilenameFromCD(cd) ?? 'download.bin';
  triggerBrowserDownload(blob, fname);
}

function parseFilenameFromCD(cd?: string): string | null {
  if (!cd) return null;
  const star = /filename\*=UTF-8''([^;]+)/i.exec(cd);
  if (star?.[1]) return decodeURIComponent(star[1]);
  const plain = /filename="?([^;"]+)"?/i.exec(cd);
  return plain?.[1] ?? null;
}

function triggerBrowserDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * 异步导出任务轮询。
 * 调用方提交导出任务后，传入 query 端点（GET 返回 { status, downloadUrl }）。
 */
export interface ExportTaskStatus {
  status: 'pending' | 'running' | 'success' | 'failed' | string;
  downloadUrl?: string;
  message?: string;
  progress?: number;
}

export interface PollExportOptions {
  intervalMs?: number;
  timeoutMs?: number;
  onTick?: (s: ExportTaskStatus) => void;
  signal?: AbortSignal;
}

export async function pollExportTask(
  statusUrl: string,
  opts: PollExportOptions = {},
): Promise<ExportTaskStatus> {
  const interval = opts.intervalMs ?? 1500;
  const timeout = opts.timeoutMs ?? 5 * 60_000;
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (opts.signal?.aborted) throw new Error('aborted');
    const res = await http.request<ExportTaskStatus>({ url: statusUrl, method: 'GET' });
    const s = res.data;
    opts.onTick?.(s);
    if (s.status === 'success' || s.status === 'failed') return s;
    await new Promise((r) => setTimeout(r, interval));
  }
  throw new Error('导出任务超时');
}

import { call } from './client';
import type { PageQuery, PageResult } from './types';
import type { ReportItem, ReportStatus, ReportType } from '@/types';
import { reports as mockReports } from '@/mock/workbench';

/**
 * L8 报告 API
 * 真接口：business-app /api/v1/report/reports*
 * Mock 兜底：@/mock/workbench (reports)
 */

export interface ReportQuery extends PageQuery {
  keyword?: string;
  type?: ReportType;
  status?: ReportStatus;
  deptName?: string;
  creatorName?: string;
  agentName?: string;
  patientId?: number | string;
  cohortId?: number | string;
  from?: string;
  to?: string;
}

function filterMock(q?: ReportQuery): ReportItem[] {
  if (!q) return mockReports;
  return mockReports.filter((r) => {
    if (q.keyword && !(r.title.includes(q.keyword) || r.reportNo.includes(q.keyword) || (r.summary ?? '').includes(q.keyword))) return false;
    if (q.type && r.type !== q.type) return false;
    if (q.status && r.status !== q.status) return false;
    if (q.deptName && r.deptName !== q.deptName) return false;
    if (q.creatorName && r.creatorName !== q.creatorName) return false;
    if (q.agentName && r.agentName !== q.agentName) return false;
    if (q.patientId != null && String(r.patientId ?? '') !== String(q.patientId)) return false;
    if (q.cohortId != null && String(r.cohortId ?? '') !== String(q.cohortId)) return false;
    return true;
  });
}

function buildQs(query?: ReportQuery): string {
  if (!query) return '';
  const q = new URLSearchParams();
  Object.entries(query).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
  });
  const qs = q.toString();
  return qs ? `?${qs}` : '';
}

export const reportApi = {
  list(query?: ReportQuery) {
    return call<PageResult<ReportItem>>(
      `/api/v1/report/reports${buildQs(query)}`,
      { method: 'GET' },
      () => {
        const items = filterMock(query);
        const page = query?.page ?? 1;
        const size = query?.size ?? 20;
        const start = (page - 1) * size;
        return {
          items: items.slice(start, start + size),
          total: items.length,
          page,
          size,
          totalPages: Math.max(1, Math.ceil(items.length / size)),
        };
      },
    );
  },

  detail(id: number | string) {
    return call<ReportItem>(
      `/api/v1/report/reports/${id}`,
      { method: 'GET' },
      () => mockReports.find((r) => String(r.id) === String(id)) ?? mockReports[0],
    );
  },

  create(payload: Partial<ReportItem>) {
    return call<ReportItem>(
      '/api/v1/report/reports',
      { method: 'POST', data: payload },
      () => ({
        ...(mockReports[0]),
        ...payload,
        id: Date.now(),
        status: 'draft',
        version: 1.0,
        createdAt: new Date().toISOString(),
      } as ReportItem),
    );
  },

  update(id: number | string, payload: Partial<ReportItem>) {
    return call<ReportItem>(
      `/api/v1/report/reports/${id}`,
      { method: 'PUT', data: payload },
      () => ({ ...(mockReports.find((r) => String(r.id) === String(id)) ?? mockReports[0]), ...payload } as ReportItem),
    );
  },

  remove(id: number | string) {
    return call<void>(
      `/api/v1/report/reports/${id}`,
      { method: 'DELETE' },
      () => undefined as unknown as void,
    );
  },

  submit(id: number | string, comment?: string) {
    return call<ReportItem>(
      `/api/v1/report/reports/${id}/_submit`,
      { method: 'POST', data: { comment } },
      () => ({ ...(mockReports.find((r) => String(r.id) === String(id)) ?? mockReports[0]), status: 'pending_review' } as ReportItem),
    );
  },

  approve(id: number | string, comment?: string) {
    return call<ReportItem>(
      `/api/v1/report/reports/${id}/_approve`,
      { method: 'POST', data: { comment } },
      () => ({ ...(mockReports.find((r) => String(r.id) === String(id)) ?? mockReports[0]), status: 'published', reviewedAt: new Date().toISOString() } as ReportItem),
    );
  },

  reject(id: number | string, comment?: string) {
    return call<ReportItem>(
      `/api/v1/report/reports/${id}/_reject`,
      { method: 'POST', data: { comment } },
      () => ({ ...(mockReports.find((r) => String(r.id) === String(id)) ?? mockReports[0]), status: 'draft' } as ReportItem),
    );
  },

  publish(id: number | string) {
    return call<ReportItem>(
      `/api/v1/report/reports/${id}/_publish`,
      { method: 'POST' },
      () => ({ ...(mockReports.find((r) => String(r.id) === String(id)) ?? mockReports[0]), status: 'published', publishedAt: new Date().toISOString() } as ReportItem),
    );
  },

  archive(id: number | string) {
    return call<ReportItem>(
      `/api/v1/report/reports/${id}/_archive`,
      { method: 'POST' },
      () => ({ ...(mockReports.find((r) => String(r.id) === String(id)) ?? mockReports[0]), status: 'archived' } as ReportItem),
    );
  },

  exportReport(id: number | string, format: 'pdf' | 'docx' = 'pdf') {
    return call<{ url: string; format: string }>(
      `/api/v1/report/reports/${id}/_export?format=${format}`,
      { method: 'POST' },
      () => ({ url: `mock://report-${id}.${format}`, format }),
    );
  },
};

// L16 · HIS 集成（商业核心）· call(path, opts, mockFn) 双态 helper
//
// 真接口由 business-app 提供：
//   GET    /api/v1/his/billing-charges               · 列表 + 翻页 + 过滤
//   GET    /api/v1/his/billing-charges/_stats        · KPI / 月报聚合
//   GET    /api/v1/his/billing-charges/_export-csv   · 导出 CSV（blob）
//   GET    /api/v1/his/billing-charges/{id}          · 详情
//   GET    /api/v1/his/billing-charges/{id}/_evidence-bundle  · 医保抽查证据包（blob）
//   POST   /api/v1/his/billing-charges/{id}/_retry           · 加入重试队列
//   POST   /api/v1/his/billing-charges/{id}/_manual-resolve  · 标记人工处理
//
//   GET    /api/v1/his/push-logs                     · HIS push 日志列表
//   GET    /api/v1/his/push-logs/_fail-top           · 失败 Top endpoint 聚合
//   GET    /api/v1/his/push-logs/{id}                · push 详情
//   POST   /api/v1/his/push-logs/{id}/_retry         · 重试
//   POST   /api/v1/his/push-logs/{id}/_mark-dead     · 标记死信
//
//   GET    /api/v1/his/adr-submissions               · ADR 上报列表
//   GET    /api/v1/his/adr-submissions/{id}          · ADR 上报详情
//   POST   /api/v1/his/adr-submissions/{id}/_query-ack · 主动查询国家系统回执
//   POST   /api/v1/his/adr-submissions/{id}/_withdraw  · 撤回
//   POST   /api/v1/his/adr-submissions/{id}/_resubmit  · 重新上报
//
//   GET    /api/v1/his/signoffs/{prescriptionId}                    · 取签字时间线
//   POST   /api/v1/his/signoffs/{prescriptionId}/_pharmacist-decide · 药师决策（带 SSO 票据）
//
// mock 始终作为兜底 —— `VITE_USE_MOCK=true` 时直接走 mockFn，
// 否则真接口走 call() 由 axios 实例发出（错误已被 client 拦截器统一处理）。

import { call } from './client';
import {
  billingCharges as mockBillingCharges,
  hisPushLogs as mockHisPushLogs,
  adrSubmissions as mockAdrSubmissions,
  billingMonthlyReport as mockBillingMonthlyReport,
  hisPush7dTrend as mockPush7dTrend,
  prescriptionReviews as mockReviews,
} from '@/mock';
import type {
  BillingCharge, ConnectorPushLog, AdrSubmissionItem, BillingMonthlyReport,
  HisPushStatus, PrescriptionSignoff,
} from '@/types';

// ─── 通用分页 envelope ────────────────────────────────────
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

function paginate<T>(items: T[], page = 1, pageSize = 20): Page<T> {
  const start = (page - 1) * pageSize;
  return { items: items.slice(start, start + pageSize), total: items.length, page, pageSize };
}

// ─── 1) BillingCharge ─────────────────────────────────────
export interface BillingChargeListQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  signoffStatus?: string;
  hisPushStatus?: HisPushStatus | 'all';
  deptName?: string;
  attendingPhysician?: string;
  amountSeg?: 'all' | 'capped' | 'normal';
  dateFrom?: string;
  dateTo?: string;
}

export interface BillingStats {
  total: number;          // 本月应收金额（元）
  received: number;       // 本月实收金额
  failed: number;         // 失败笔数
  capped: number;         // 触顶笔数
  acked: number;          // 已 ACK 笔数
  avgPerBedDay: number;
  receivedPct: number;
  monthly: BillingMonthlyReport;
  monthlySpark: number[];
}

function computeBillingStats(rows: BillingCharge[]): BillingStats {
  const monthRows = rows.filter((b) => b.chargeDate.startsWith('2026-05'));
  const total = monthRows.reduce((s, b) => s + b.amountYuan, 0);
  const received = monthRows.filter((b) => b.hisPushStatus === 'acked').reduce((s, b) => s + b.amountYuan, 0);
  const failed = monthRows.filter((b) => b.hisPushStatus === 'failed' || b.hisPushStatus === 'dead').length;
  const capped = monthRows.filter((b) => b.cappedReached).length;
  const acked = monthRows.filter((b) => b.hisPushStatus === 'acked').length;
  return {
    total, received, failed, capped, acked,
    avgPerBedDay: 15,
    receivedPct: total ? (received / total) * 100 : 0,
    monthly: mockBillingMonthlyReport,
    monthlySpark: mockBillingMonthlyReport.dailyTrend.slice(-7).map((d) => d.amount),
  };
}

export const billingChargeApi = {
  list(q: BillingChargeListQuery = {}): Promise<Page<BillingCharge>> {
    return call<Page<BillingCharge>>(
      '/api/v1/his/billing-charges',
      { method: 'GET', params: q },
      () => paginate(mockBillingCharges, q.page ?? 1, q.pageSize ?? 200),
    );
  },

  /** 一次性返回 KPI 及 sparkline · 减少前端聚合 */
  stats(): Promise<BillingStats> {
    return call<BillingStats>(
      '/api/v1/his/billing-charges/_stats',
      { method: 'GET' },
      () => computeBillingStats(mockBillingCharges),
    );
  },

  /** 导出 CSV · 真接口返回 blob */
  exportCsv(q: BillingChargeListQuery = {}): Promise<Blob> {
    return call<Blob>(
      '/api/v1/his/billing-charges/_export-csv',
      { method: 'GET', params: q, responseType: 'blob' },
      () => new Blob(['BC ID,Patient,Amount\n(mock)'], { type: 'text/csv' }),
    );
  },

  detail(id: string): Promise<BillingCharge> {
    return call<BillingCharge>(
      `/api/v1/his/billing-charges/${id}`,
      { method: 'GET' },
      () => mockBillingCharges.find((x) => x.id === id) ?? mockBillingCharges[0],
    );
  },

  /** 取证据包 · blob 流 */
  evidenceBundle(id: string): Promise<Blob> {
    return call<Blob>(
      `/api/v1/his/billing-charges/${id}/_evidence-bundle`,
      { method: 'GET', responseType: 'blob' },
      () => new Blob([`mock evidence bundle for ${id}`], { type: 'application/zip' }),
    );
  },

  retry(id: string): Promise<{ ok: true }> {
    return call<{ ok: true }>(
      `/api/v1/his/billing-charges/${id}/_retry`,
      { method: 'POST' },
      () => ({ ok: true }),
    );
  },

  manualResolve(id: string, note?: string): Promise<{ ok: true }> {
    return call<{ ok: true }>(
      `/api/v1/his/billing-charges/${id}/_manual-resolve`,
      { method: 'POST', data: { note } },
      () => ({ ok: true }),
    );
  },

  /** 取消加收：标记为不再向 HIS 推送 */
  cancel(id: string, reason?: string): Promise<{ ok: true }> {
    return call<{ ok: true }>(
      `/api/v1/his/billing-charges/${id}/_cancel`,
      { method: 'POST', data: { reason } },
      () => ({ ok: true }),
    );
  },
};

// ─── 2) HIS Push Logs ─────────────────────────────────────
export interface HisPushListQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: HisPushStatus | 'all';
  resourceType?: ConnectorPushLog['resourceType'] | 'all';
}

export interface HisPushFailTop {
  endpoint: string;
  count: number;
  lastError?: string;
}

export interface HisPushFailTopResult {
  top: HisPushFailTop[];
  push7dTrend: typeof mockPush7dTrend;
}

export const hisPushApi = {
  list(q: HisPushListQuery = {}): Promise<Page<ConnectorPushLog>> {
    return call<Page<ConnectorPushLog>>(
      '/api/v1/his/push-logs',
      { method: 'GET', params: q },
      () => paginate(mockHisPushLogs, q.page ?? 1, q.pageSize ?? 200),
    );
  },

  failTop(limit = 5): Promise<HisPushFailTopResult> {
    return call<HisPushFailTopResult>(
      '/api/v1/his/push-logs/_fail-top',
      { method: 'GET', params: { limit } },
      () => {
        const groups: Record<string, HisPushFailTop> = {};
        mockHisPushLogs.filter((l) => l.status === 'failed' || l.status === 'dead').forEach((l) => {
          groups[l.targetEndpoint] = groups[l.targetEndpoint] ?? { endpoint: l.targetEndpoint, count: 0 };
          groups[l.targetEndpoint].count += 1;
          groups[l.targetEndpoint].lastError = l.errorMessage;
        });
        return {
          top: Object.values(groups).sort((a, b) => b.count - a.count).slice(0, limit),
          push7dTrend: mockPush7dTrend,
        };
      },
    );
  },

  detail(id: string): Promise<ConnectorPushLog> {
    return call<ConnectorPushLog>(
      `/api/v1/his/push-logs/${id}`,
      { method: 'GET' },
      () => mockHisPushLogs.find((x) => x.id === id) ?? mockHisPushLogs[0],
    );
  },

  retry(id: string): Promise<{ ok: true }> {
    return call<{ ok: true }>(
      `/api/v1/his/push-logs/${id}/_retry`,
      { method: 'POST' },
      () => ({ ok: true }),
    );
  },

  markDead(id: string): Promise<{ ok: true }> {
    return call<{ ok: true }>(
      `/api/v1/his/push-logs/${id}/_mark-dead`,
      { method: 'POST' },
      () => ({ ok: true }),
    );
  },
};

// ─── 3) ADR Submissions ──────────────────────────────────
export interface AdrListQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: AdrSubmissionItem['status'] | 'all';
  targetSystem?: string;
}

export const adrSubmissionApi = {
  list(q: AdrListQuery = {}): Promise<Page<AdrSubmissionItem>> {
    return call<Page<AdrSubmissionItem>>(
      '/api/v1/his/adr-submissions',
      { method: 'GET', params: q },
      () => paginate(mockAdrSubmissions, q.page ?? 1, q.pageSize ?? 200),
    );
  },

  detail(id: string): Promise<AdrSubmissionItem> {
    return call<AdrSubmissionItem>(
      `/api/v1/his/adr-submissions/${id}`,
      { method: 'GET' },
      () => mockAdrSubmissions.find((x) => x.id === id) ?? mockAdrSubmissions[0],
    );
  },

  queryAck(id: string): Promise<AdrSubmissionItem> {
    return call<AdrSubmissionItem>(
      `/api/v1/his/adr-submissions/${id}/_query-ack`,
      { method: 'POST' },
      () => mockAdrSubmissions.find((x) => x.id === id) ?? mockAdrSubmissions[0],
    );
  },

  withdraw(id: string, reason?: string): Promise<{ ok: true }> {
    return call<{ ok: true }>(
      `/api/v1/his/adr-submissions/${id}/_withdraw`,
      { method: 'POST', data: { reason } },
      () => ({ ok: true }),
    );
  },

  resubmit(id: string): Promise<{ ok: true }> {
    return call<{ ok: true }>(
      `/api/v1/his/adr-submissions/${id}/_resubmit`,
      { method: 'POST' },
      () => ({ ok: true }),
    );
  },
};

// ─── 4) Signoff Timeline · 共享 ───────────────────────────

/** 前端 mock 一个 SSO ticket · 后端 pharmacistDecide 接口验证 */
export function getMockSsoTicket(): string {
  const id = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);
  return 'mock-sso-' + id;
}

export interface PharmacistDecidePayload {
  decision: 'approve' | 'amend' | 'reject';
  note?: string;
  ssoTicket: string;        // 由 getMockSsoTicket() 生成
}

export interface SignoffResult {
  prescriptionId: number | string;
  signoff?: PrescriptionSignoff | null;
}

function pickSignoff(prescriptionId: number): PrescriptionSignoff | undefined {
  const r = mockReviews.find((x) => x.id === prescriptionId);
  return r?.signoff;
}

export const signoffApi = {
  get(prescriptionId: number | string): Promise<SignoffResult> {
    const idNum = Number(prescriptionId);
    return call<SignoffResult>(
      `/api/v1/his/signoffs/${prescriptionId}`,
      { method: 'GET' },
      () => {
        const sg = pickSignoff(idNum) ?? mockReviews[0]?.signoff;
        return {
          prescriptionId: idNum,
          signoff: sg ?? ({ status: 'ai_flagged' } as PrescriptionSignoff),
        };
      },
    );
  },

  pharmacistDecide(prescriptionId: number | string, payload: PharmacistDecidePayload): Promise<SignoffResult> {
    const decision = payload.decision === 'approve' ? 'accept' : payload.decision;
    return call<SignoffResult>(
      '/api/v1/his/signoffs/_pharmacist-decide',
      { method: 'POST', data: { reviewId: prescriptionId, decision, comment: payload.note, ssoTicket: payload.ssoTicket } },
      () => {
        const sg = pickSignoff(Number(prescriptionId)) ?? ({ status: 'pharmacist_decided' } as PrescriptionSignoff);
        return {
          prescriptionId,
          signoff: { ...sg, status: 'pharmacist_decided', pharmacistDecision: decision },
        };
      },
    );
  },
};

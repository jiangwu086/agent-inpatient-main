import { call } from './client';
import type { PageQuery, PageResult } from './types';
import type {
  ConnectorItem,
  MappingRuleItem,
  DictionaryEntry,
  ImportTaskItem,
} from '@/types';
import {
  connectorsFull,
  mappingRules,
  dictionaryEntriesFull,
  dictCandidates,
  importTasks,
  cdrCoverageMatrix,
  dataQualitySummary,
} from '@/mock';

/**
 * L12 数据接入 - 连接器 / Mapping / 字典 / 数据质量 / 数据导入
 *
 * 真接口路径前缀：/api/v1/connector
 * Mock 兜底用于本地开发与离线演示。
 */

export interface ConnectorQuery extends PageQuery {
  status?: 'active' | 'paused' | 'error';
  sourceType?: string;
  q?: string;
}

export interface MappingQuery extends PageQuery {
  connectorId?: number;
  resourceType?: string;
  status?: 'active' | 'draft' | 'archived';
  q?: string;
}

export interface DictionaryQuery extends PageQuery {
  dictCode?: string;
  matchStatus?: DictionaryEntry['matchStatus'];
  q?: string;
}

export interface ImportTaskQuery extends PageQuery {
  status?: ImportTaskItem['status'];
  connectorId?: number;
  q?: string;
}

export interface DictCandidate {
  code: string;
  label: string;
  similarity: number;
  meta?: string;
}

function paginate<T>(items: T[], q?: PageQuery): PageResult<T> {
  const page = q?.page ?? 1;
  const size = q?.size ?? (items.length || 20);
  const start = (page - 1) * size;
  const slice = items.slice(start, start + size);
  return {
    items: slice,
    total: items.length,
    page,
    size,
    totalPages: Math.max(1, Math.ceil(items.length / size)),
  };
}

function qs(params?: object): string {
  if (!params) return '';
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '') continue;
    u.append(k, String(v));
  }
  const s = u.toString();
  return s ? `?${s}` : '';
}

/* ───────────────────────────── Connectors ───────────────────────────── */

export const connectorApi = {
  list(query?: ConnectorQuery): Promise<PageResult<ConnectorItem>> {
    return call<PageResult<ConnectorItem>>(
      `/api/v1/connector/connectors${qs(query)}`,
      { method: 'GET' },
      () => {
        const filtered = connectorsFull.filter((c) => {
          if (query?.status && c.status !== query.status) return false;
          if (query?.sourceType && c.sourceType !== query.sourceType) return false;
          if (query?.q && !`${c.name}${c.code}${c.endpoint}${c.vendor ?? ''}`.toLowerCase().includes(query.q.toLowerCase())) return false;
          return true;
        });
        return paginate(filtered, query);
      },
    );
  },

  get(id: number | string): Promise<ConnectorItem> {
    return call<ConnectorItem>(
      `/api/v1/connector/connectors/${id}`,
      { method: 'GET' },
      () => connectorsFull.find((c) => String(c.id) === String(id)) ?? connectorsFull[0],
    );
  },

  create(payload: Partial<ConnectorItem>): Promise<ConnectorItem> {
    return call<ConnectorItem>(
      `/api/v1/connector/connectors`,
      { method: 'POST', data: payload },
      () => ({ ...(connectorsFull[0]), ...payload, id: Date.now() } as ConnectorItem),
    );
  },

  update(id: number | string, payload: Partial<ConnectorItem>): Promise<ConnectorItem> {
    return call<ConnectorItem>(
      `/api/v1/connector/connectors/${id}`,
      { method: 'PUT', data: payload },
      () => ({ ...(connectorsFull.find((c) => String(c.id) === String(id)) ?? connectorsFull[0]), ...payload } as ConnectorItem),
    );
  },

  remove(id: number | string): Promise<void> {
    return call<void>(
      `/api/v1/connector/connectors/${id}`,
      { method: 'DELETE' },
      () => undefined as unknown as void,
    );
  },

  pause(id: number | string): Promise<void> {
    return call<void>(
      `/api/v1/connector/connectors/${id}/_pause`,
      { method: 'POST' },
      () => undefined as unknown as void,
    );
  },

  resume(id: number | string): Promise<void> {
    return call<void>(
      `/api/v1/connector/connectors/${id}/_resume`,
      { method: 'POST' },
      () => undefined as unknown as void,
    );
  },

  test(id: number | string): Promise<{ ok: boolean; message?: string; latencyMs?: number }> {
    return call(
      `/api/v1/connector/connectors/${id}/_test`,
      { method: 'POST' },
      () => ({ ok: true, latencyMs: 42 }),
    );
  },

  // ── REST API Pull 子接口 endpoints ─────────────────
  listEndpoints(connectorId: number | string): Promise<import('@/types').ConnectorEndpoint[]> {
    return call(`/api/v1/connector/connectors/${connectorId}/endpoints`, { method: 'GET' });
  },
  createEndpoint(connectorId: number | string, body: Partial<import('@/types').ConnectorEndpoint>): Promise<import('@/types').ConnectorEndpoint> {
    return call(`/api/v1/connector/connectors/${connectorId}/endpoints`, { method: 'POST', data: body });
  },
  updateEndpoint(endpointId: number | string, body: Partial<import('@/types').ConnectorEndpoint>): Promise<import('@/types').ConnectorEndpoint> {
    return call(`/api/v1/connector/connectors/endpoints/${endpointId}`, { method: 'PUT', data: body });
  },
  deleteEndpoint(endpointId: number | string): Promise<void> {
    return call(`/api/v1/connector/connectors/endpoints/${endpointId}`, { method: 'DELETE' });
  },
  testEndpoint(endpointId: number | string): Promise<{ ok: boolean; message?: string; samplePreview?: unknown }> {
    return call(`/api/v1/connector/connectors/endpoints/${endpointId}/_test`, { method: 'POST' });
  },
};

/* ───────────────────────────── Mapping Rules ─────────────────────────── */

export const mappingApi = {
  list(query?: MappingQuery): Promise<PageResult<MappingRuleItem>> {
    return call<PageResult<MappingRuleItem>>(
      `/api/v1/connector/mappings${qs(query)}`,
      { method: 'GET' },
      () => {
        const filtered = mappingRules.filter((m) => {
          if (query?.connectorId && m.connectorId !== query.connectorId) return false;
          if (query?.resourceType && m.resourceType !== query.resourceType) return false;
          if (query?.status && m.status !== query.status) return false;
          if (query?.q && !`${m.code}${m.connectorName}${m.resourceType}${m.resourceLabel}`.toLowerCase().includes(query.q.toLowerCase())) return false;
          return true;
        });
        return paginate(filtered, query);
      },
    );
  },

  get(id: number | string): Promise<MappingRuleItem> {
    return call<MappingRuleItem>(
      `/api/v1/connector/mappings/${id}`,
      { method: 'GET' },
      () => mappingRules.find((m) => String(m.id) === String(id)) ?? mappingRules[0],
    );
  },

  create(payload: Partial<MappingRuleItem>): Promise<MappingRuleItem> {
    return call<MappingRuleItem>(
      `/api/v1/connector/mappings`,
      { method: 'POST', data: payload },
      () => ({ ...mappingRules[0], ...payload, id: Date.now() } as MappingRuleItem),
    );
  },

  update(id: number | string, payload: Partial<MappingRuleItem>): Promise<MappingRuleItem> {
    return call<MappingRuleItem>(
      `/api/v1/connector/mappings/${id}`,
      { method: 'PUT', data: payload },
      () => ({ ...(mappingRules.find((m) => String(m.id) === String(id)) ?? mappingRules[0]), ...payload } as MappingRuleItem),
    );
  },

  remove(id: number | string): Promise<void> {
    return call<void>(
      `/api/v1/connector/mappings/${id}`,
      { method: 'DELETE' },
      () => undefined as unknown as void,
    );
  },

  publish(id: number | string): Promise<MappingRuleItem> {
    return call<MappingRuleItem>(
      `/api/v1/connector/mappings/${id}/_publish`,
      { method: 'POST' },
      () => mappingRules.find((m) => String(m.id) === String(id)) ?? mappingRules[0],
    );
  },

  test(id: number | string, sample: unknown): Promise<{ output: unknown; durationMs: number }> {
    return call(
      `/api/v1/connector/mappings/${id}/_test`,
      { method: 'POST', data: { sample } },
      () => ({ output: sample, durationMs: 12 }),
    );
  },
};

/* ───────────────────────────── Dictionaries ─────────────────────────── */

export const dictionaryApi = {
  // 字典清单
  dicts(): Promise<{ code: string; name: string; description?: string; total?: number; unmatchedCount?: number }[]> {
    return call(`/api/v1/connector/dictionaries`, { method: 'GET' });
  },

  // 兼容旧接口名：条目分页（按 dictCode 切到正确的 entries 子路径）
  list(query?: DictionaryQuery): Promise<PageResult<DictionaryEntry>> {
    const code = query?.dictCode ?? 'drug';
    const params: Record<string, unknown> = {
      page: query?.page ?? 1,
      size: query?.size ?? 50,
    };
    if (query?.q)            params.q           = query.q;
    if (query?.matchStatus)  params.matchStatus = query.matchStatus;
    return call<PageResult<DictionaryEntry>>(
      `/api/v1/connector/dictionaries/${encodeURIComponent(code)}/entries${qs(params)}`,
      { method: 'GET' },
      () => {
        const filtered = dictionaryEntriesFull.filter((e) => {
          if (e.dictCode !== code) return false;
          if (query?.matchStatus && e.matchStatus !== query.matchStatus) return false;
          if (query?.q && !`${e.sourceCode}${e.sourceLabel}${e.standardCode ?? ''}${e.standardLabel ?? ''}`.toLowerCase().includes(query.q.toLowerCase())) return false;
          return true;
        });
        return paginate(filtered, query);
      },
    );
  },

  // 候选：后端还没实现，保留 mock 兜底（LLM 候选 Phase 3 接入 ai-engine）
  candidates(entryId: number | string, sourceCode?: string): Promise<DictCandidate[]> {
    return call<DictCandidate[]>(
      `/api/v1/connector/dictionaries/_candidates${qs({ entryId, sourceCode })}`,
      { method: 'GET' },
      () => {
        if (sourceCode && dictCandidates[sourceCode]) return dictCandidates[sourceCode];
        const entry = dictionaryEntriesFull.find((e) => String(e.id) === String(entryId));
        if (entry && dictCandidates[entry.sourceCode]) return dictCandidates[entry.sourceCode];
        return [];
      },
    );
  },

  confirm(dictCode: string, entryId: number | string, payload: { standardCode: string; standardLabel?: string }): Promise<DictionaryEntry> {
    return call<DictionaryEntry>(
      `/api/v1/connector/dictionaries/${encodeURIComponent(dictCode)}/entries/${entryId}/_confirm`,
      { method: 'POST', data: payload },
    );
  },

  reject(dictCode: string, entryId: number | string, reason?: string): Promise<DictionaryEntry> {
    return call<DictionaryEntry>(
      `/api/v1/connector/dictionaries/${encodeURIComponent(dictCode)}/entries/${entryId}/_reject`,
      { method: 'POST', data: { reason } },
    );
  },

  batchAuto(dictCode: string, limit = 100): Promise<{ matched: number; remaining: number }> {
    return call(
      `/api/v1/connector/dictionaries/${encodeURIComponent(dictCode)}/entries/_batch-auto${qs({ limit })}`,
      { method: 'POST' });
  },

  importCsv(dictCode: string, csv: string): Promise<{ imported: number; skipped?: number }> {
    return call(
      `/api/v1/connector/dictionaries/${encodeURIComponent(dictCode)}/entries/_import-csv`,
      { method: 'POST', data: csv, headers: { 'Content-Type': 'text/csv' } });
  },
};

/* ───────────────────────────── Data Quality ──────────────────────────── */

export const dataQualityApi = {
  summary(): Promise<typeof dataQualitySummary> {
    return call(
      `/api/v1/connector/data-quality/summary`,
      { method: 'GET' },
      () => dataQualitySummary,
    );
  },

  coverage(): Promise<typeof cdrCoverageMatrix> {
    return call(
      `/api/v1/connector/data-quality/coverage`,
      { method: 'GET' },
      () => cdrCoverageMatrix,
    );
  },
};

/* ───────────────────────────── Raw Event (运营兜底) ───────────────────── */

export interface RawEventRow {
  id: number;
  source_id: number;
  event_type: string;
  raw_hash: string;
  received_at: string;
  processed_at?: string;
  process_status: 'pending' | 'processed' | 'failed';
  process_error?: string;
  retry_count: number;
  payload_size?: number;
  raw_payload?: string;
}

export const rawEventApi = {
  list(query?: { sourceId?: number; status?: string; eventType?: string; from?: string; to?: string; page?: number; size?: number }) {
    return call<{ items: RawEventRow[]; total: number; page: number; size: number }>(
      `/api/v1/connector/raw-events${qs(query)}`, { method: 'GET' });
  },
  detail(id: number, receivedAt: string) {
    return call<RawEventRow>(
      `/api/v1/connector/raw-events/${id}${qs({ receivedAt })}`, { method: 'GET' });
  },
  replay(id: number, receivedAt: string) {
    return call<{ ok: boolean; rowsWritten: number; error?: string }>(
      `/api/v1/connector/raw-events/${id}/_replay${qs({ receivedAt })}`, { method: 'POST' });
  },
  summary(sourceId?: number) {
    return call<{ total: number; processed: number; failed: number; pending: number }>(
      `/api/v1/connector/raw-events/_summary${qs({ sourceId })}`, { method: 'GET' });
  },
};

/* ───────────────────────────── outbox / push-log ───────────────────────── */

export interface PushLogRow {
  id: number;
  connector_id: number;
  resource_type: string;
  resource_id: number;
  endpoint_path?: string;
  request_method?: string;
  response_status?: number;
  status: 'queued' | 'sending' | 'sent' | 'acked' | 'retrying' | 'failed' | 'dead';
  retry_count: number;
  next_retry_at?: string;
  last_error?: string;
  created_at: string;
  duration_ms?: number;
  request_payload?: string;
  response_body?: string;
}

export const pushLogApi = {
  list(query?: { connectorId?: number; status?: string; resourceType?: string; page?: number; size?: number }) {
    return call<{ items: PushLogRow[]; total: number; page: number; size: number }>(
      `/api/v1/connector/push-log${qs(query)}`, { method: 'GET' });
  },
  detail(id: number) {
    return call<PushLogRow>(`/api/v1/connector/push-log/${id}`, { method: 'GET' });
  },
  requeue(id: number) {
    return call<boolean>(`/api/v1/connector/push-log/${id}/_requeue`, { method: 'POST' });
  },
  cancel(id: number) {
    return call<boolean>(`/api/v1/connector/push-log/${id}/_cancel`, { method: 'POST' });
  },
  summary(connectorId?: number) {
    return call<{ total: number; sent: number; dead: number; retrying: number; queued: number; avg_ms?: number }>(
      `/api/v1/connector/push-log/_summary${qs({ connectorId })}`, { method: 'GET' });
  },
};

/* ───────────────────────────── 全局事件日志 ─────────────────────────────── */

export interface EventLogRow {
  id: number;
  connectorId: number;
  connectorCode?: string;
  connectorName?: string;
  ts: string;
  level: 'info' | 'warning' | 'critical';
  eventType: string;
  resourceType?: string;
  resourceId?: string;
  message: string;
  rawPayload?: string;
}

export const eventLogApi = {
  list(query?: { connectorId?: number; level?: string; eventType?: string; q?: string; from?: string; to?: string; page?: number; size?: number }) {
    return call<PageResult<EventLogRow>>(
      `/api/v1/connector/events${qs(query)}`, { method: 'GET' });
  },
};

/* ───────────────────────────── 启动期体检 ──────────────────────────────── */

export interface PreflightIssue {
  level: 'critical' | 'warning' | 'info';
  code: string;
  message: string;
}

export const preflightApi = {
  issues(): Promise<PreflightIssue[]> {
    return call<PreflightIssue[]>(`/api/v1/connector/_preflight`, { method: 'GET' });
  },
};

/* ───────────────────────────── Import Tasks ──────────────────────────── */

export const importTaskApi = {
  list(query?: ImportTaskQuery): Promise<PageResult<ImportTaskItem>> {
    return call<PageResult<ImportTaskItem>>(
      `/api/v1/connector/import-tasks${qs(query)}`,
      { method: 'GET' },
      () => {
        const filtered = importTasks.filter((t) => {
          if (query?.status && t.status !== query.status) return false;
          if (query?.connectorId && t.connectorId !== query.connectorId) return false;
          if (query?.q && !`${t.name}${t.source}`.toLowerCase().includes(query.q.toLowerCase())) return false;
          return true;
        });
        return paginate(filtered, query);
      },
    );
  },

  get(id: number | string): Promise<ImportTaskItem> {
    return call<ImportTaskItem>(
      `/api/v1/connector/import-tasks/${id}`,
      { method: 'GET' },
      () => importTasks.find((t) => String(t.id) === String(id)) ?? importTasks[0],
    );
  },

  create(payload: Partial<ImportTaskItem>): Promise<ImportTaskItem> {
    return call<ImportTaskItem>(
      `/api/v1/connector/import-tasks`,
      { method: 'POST', data: payload },
      () => ({ ...importTasks[0], ...payload, id: Date.now() } as ImportTaskItem),
    );
  },

  pause(id: number | string): Promise<void> {
    return call<void>(
      `/api/v1/connector/import-tasks/${id}/_pause`,
      { method: 'POST' },
      () => undefined as unknown as void,
    );
  },

  resume(id: number | string): Promise<void> {
    return call<void>(
      `/api/v1/connector/import-tasks/${id}/_resume`,
      { method: 'POST' },
      () => undefined as unknown as void,
    );
  },

  cancel(id: number | string): Promise<void> {
    return call<void>(
      `/api/v1/connector/import-tasks/${id}/_cancel`,
      { method: 'POST' },
      () => undefined as unknown as void,
    );
  },

  retry(id: number | string): Promise<void> {
    return call<void>(
      `/api/v1/connector/import-tasks/${id}/_retry`,
      { method: 'POST' },
      () => undefined as unknown as void,
    );
  },
};

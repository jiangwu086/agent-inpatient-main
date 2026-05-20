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
  list(query?: DictionaryQuery): Promise<PageResult<DictionaryEntry>> {
    return call<PageResult<DictionaryEntry>>(
      `/api/v1/connector/dictionaries${qs(query)}`,
      { method: 'GET' },
      () => {
        const filtered = dictionaryEntriesFull.filter((e) => {
          if (query?.dictCode && e.dictCode !== query.dictCode) return false;
          if (query?.matchStatus && e.matchStatus !== query.matchStatus) return false;
          if (query?.q && !`${e.sourceCode}${e.sourceLabel}${e.standardCode ?? ''}${e.standardLabel ?? ''}`.toLowerCase().includes(query.q.toLowerCase())) return false;
          return true;
        });
        return paginate(filtered, query);
      },
    );
  },

  candidates(entryId: number | string, sourceCode?: string): Promise<DictCandidate[]> {
    return call<DictCandidate[]>(
      `/api/v1/connector/dictionaries/${entryId}/candidates`,
      { method: 'GET' },
      () => {
        if (sourceCode && dictCandidates[sourceCode]) return dictCandidates[sourceCode];
        // 退化兜底
        const entry = dictionaryEntriesFull.find((e) => String(e.id) === String(entryId));
        if (entry && dictCandidates[entry.sourceCode]) return dictCandidates[entry.sourceCode];
        return [];
      },
    );
  },

  confirm(entryId: number | string, payload: { standardCode: string; standardLabel?: string }): Promise<DictionaryEntry> {
    return call<DictionaryEntry>(
      `/api/v1/connector/dictionaries/${entryId}/_confirm`,
      { method: 'POST', data: payload },
      () => ({
        ...(dictionaryEntriesFull.find((e) => String(e.id) === String(entryId)) ?? dictionaryEntriesFull[0]),
        ...payload,
        matchStatus: 'human_confirmed',
      } as DictionaryEntry),
    );
  },

  reject(entryId: number | string): Promise<DictionaryEntry> {
    return call<DictionaryEntry>(
      `/api/v1/connector/dictionaries/${entryId}/_reject`,
      { method: 'POST' },
      () => ({
        ...(dictionaryEntriesFull.find((e) => String(e.id) === String(entryId)) ?? dictionaryEntriesFull[0]),
        matchStatus: 'rejected',
      } as DictionaryEntry),
    );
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
};

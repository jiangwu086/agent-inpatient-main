import { call } from './client';
import type { PageQuery, PageResult } from './types';
import type { KnowledgeBaseItem, KnowledgeDocument } from '@/types';
import { knowledgeBases as mockBases, knowledgeSearchHistory as mockHistory } from '@/mock/knowledge';

/**
 * L7 知识库 API
 * 真接口：business-app /api/v1/knowledge/bases*
 * Mock 兜底：@/mock/knowledge
 */

export interface KnowledgeBaseQuery extends PageQuery {
  keyword?: string;
  category?: string;
  visibility?: string;
}

export interface KnowledgePreviewParams {
  query: string;
  topK?: number;
}

export interface KnowledgePreviewPassage {
  documentId: number;
  filename: string;
  chunkIndex: number;
  text: string;
  score: number;
}

export interface KnowledgeSearchHistoryItem {
  query: string;
  kbId: number;
  topScore: number;
  passages: number;
  at: string;
}

function filterMock(q?: KnowledgeBaseQuery): KnowledgeBaseItem[] {
  if (!q) return mockBases;
  return mockBases.filter((b) => {
    if (q.keyword && !(b.name.includes(q.keyword) || b.code.includes(q.keyword) || (b.description ?? '').includes(q.keyword))) return false;
    if (q.category && b.category !== q.category) return false;
    if (q.visibility && b.visibility !== q.visibility) return false;
    return true;
  });
}

export const knowledgeApi = {
  list(query?: KnowledgeBaseQuery) {
    const q = new URLSearchParams();
    if (query?.page != null) q.set('page', String(query.page));
    if (query?.size != null) q.set('size', String(query.size));
    if (query?.keyword) q.set('keyword', query.keyword);
    if (query?.category) q.set('category', query.category);
    if (query?.visibility) q.set('visibility', query.visibility);
    const qs = q.toString();
    return call<PageResult<KnowledgeBaseItem>>(
      `/api/v1/knowledge/bases${qs ? `?${qs}` : ''}`,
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
    return call<KnowledgeBaseItem>(
      `/api/v1/knowledge/bases/${id}`,
      { method: 'GET' },
      () => mockBases.find((b) => String(b.id) === String(id)) ?? mockBases[0],
    );
  },

  create(payload: Partial<KnowledgeBaseItem>) {
    return call<KnowledgeBaseItem>(
      '/api/v1/knowledge/bases',
      { method: 'POST', data: payload },
      () => ({
        ...(mockBases[0] as KnowledgeBaseItem),
        ...payload,
        id: Date.now(),
        createdAt: new Date().toISOString(),
        lastUpdatedAt: new Date().toISOString(),
      } as KnowledgeBaseItem),
    );
  },

  update(id: number | string, payload: Partial<KnowledgeBaseItem>) {
    return call<KnowledgeBaseItem>(
      `/api/v1/knowledge/bases/${id}`,
      { method: 'PUT', data: payload },
      () => ({ ...(mockBases.find((b) => String(b.id) === String(id)) ?? mockBases[0]), ...payload } as KnowledgeBaseItem),
    );
  },

  remove(id: number | string) {
    return call<void>(
      `/api/v1/knowledge/bases/${id}`,
      { method: 'DELETE' },
      () => undefined as unknown as void,
    );
  },

  reindex(id: number | string) {
    return call<{ taskId: string }>(
      `/api/v1/knowledge/bases/${id}/_reindex`,
      { method: 'POST' },
      () => ({ taskId: `reindex-${id}-${Date.now()}` }),
    );
  },

  documents(id: number | string) {
    return call<KnowledgeDocument[]>(
      `/api/v1/knowledge/bases/${id}/documents`,
      { method: 'GET' },
      () => mockBases.find((b) => String(b.id) === String(id))?.documents ?? [],
    );
  },

  addDocument(id: number | string, payload: Partial<KnowledgeDocument>) {
    return call<KnowledgeDocument>(
      `/api/v1/knowledge/bases/${id}/documents`,
      { method: 'POST', data: payload },
      () => ({
        id: Date.now(),
        filename: payload.filename ?? 'untitled',
        size: payload.size ?? 0,
        type: payload.type ?? 'pdf',
        uploadedAt: new Date().toISOString(),
        uploadedBy: 'mock',
        chunks: 0,
        status: 'processing',
        ...payload,
      } as KnowledgeDocument),
    );
  },

  removeDocument(kbId: number | string, docId: number | string) {
    return call<void>(
      `/api/v1/knowledge/bases/${kbId}/documents/${docId}`,
      { method: 'DELETE' },
      () => undefined as unknown as void,
    );
  },

  preview(id: number | string, params: KnowledgePreviewParams) {
    return call<KnowledgePreviewPassage[]>(
      `/api/v1/knowledge/bases/${id}/_preview`,
      { method: 'POST', data: params },
      () => {
        const docs = mockBases.find((b) => String(b.id) === String(id))?.documents ?? [];
        return docs.slice(0, params.topK ?? 5).map((d, i) => ({
          documentId: d.id,
          filename: d.filename,
          chunkIndex: i,
          text: `[mock 命中] ${params.query} —— 来自 ${d.filename}`,
          score: 0.95 - i * 0.05,
        }));
      },
    );
  },

  search(query: string, kbId?: number | string, topK = 5) {
    return call<KnowledgePreviewPassage[]>(
      `/api/v1/knowledge/bases/_search`,
      { method: 'POST', data: { query, kbId, topK } },
      () => {
        const target = kbId
          ? mockBases.find((b) => String(b.id) === String(kbId))
          : mockBases[0];
        const docs = target?.documents ?? [];
        return docs.slice(0, topK).map((d, i) => ({
          documentId: d.id,
          filename: d.filename,
          chunkIndex: i,
          text: `[mock 全局命中] ${query} —— ${d.filename}`,
          score: 0.92 - i * 0.04,
        }));
      },
    );
  },

  searchHistory(kbId?: number | string) {
    return call<KnowledgeSearchHistoryItem[]>(
      `/api/v1/knowledge/bases/_search/history${kbId ? `?kbId=${kbId}` : ''}`,
      { method: 'GET' },
      () => (kbId ? mockHistory.filter((h) => String(h.kbId) === String(kbId)) : mockHistory),
    );
  },
};

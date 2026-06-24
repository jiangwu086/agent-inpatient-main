import { call, callList } from './client';
import type { SkillItem } from '@/types';
import { skills as mockSkills } from '@/mock/skills';

/**
 * L6 Skill 库 API。
 *
 * 真接口：/api/v1/skill/skills*
 *   - GET    /api/v1/skill/skills
 *   - GET    /api/v1/skill/skills/:id
 *   - POST   /api/v1/skill/skills
 *   - PUT    /api/v1/skill/skills/:id
 *   - DELETE /api/v1/skill/skills/:id
 *   - POST   /api/v1/skill/skills/:id/_subscribe
 *   - POST   /api/v1/skill/skills/:id/_unsubscribe
 *   - POST   /api/v1/skill/skills/_sync     （从外部 Skill 系统同步）
 *   - POST   /api/v1/skill/skills/:id/_invoke（调试/运行调用）
 */

export interface SkillListQuery {
  category?: string;
  type?: string;
  status?: string;
  keyword?: string;
  subscribed?: boolean;
  page?: number;
  size?: number;
}

export interface SkillSaveDto extends Partial<SkillItem> {
  code: string;
  name: string;
  category: SkillItem['category'];
  type: SkillItem['type'];
  description: string;
  invocationMode?: 'sync' | 'async';
  endpointUrl?: string;
  authMethod?: 'none' | 'bearer' | 'basic' | 'apikey' | 'api_key';
  authRef?: string;
  timeoutSeconds?: number;
  retryCount?: number;
  docUrl?: string;
  inputSchemaJson?: string;
  outputSchemaJson?: string;
  exampleJson?: string;
}

export interface SkillInvokeResult {
  ok: boolean;
  statusCode: number;
  durationMs: number;
  rawBody?: string;
  error?: string;
}

export interface SkillInvocationItem {
  id: string | number;
  invocationId: string;
  skillId: string | number;
  executionId?: string | number;
  status: 'pending' | 'running' | 'completed' | 'success' | 'failed' | 'timeout' | 'cancelled';
  invokedAt?: string;
  callbackAt?: string;
  httpStatus?: number;
  durationMs?: number;
  errorMessage?: string;
}

export const skillApi = {
  list(query?: SkillListQuery): Promise<SkillItem[]> {
    return callList<SkillItem>(
      '/api/v1/skill/skills',
      { method: 'GET', params: query },
      () => mockSkills,
    );
  },

  get(id: string | number): Promise<SkillItem> {
    return call<SkillItem>(
      `/api/v1/skill/skills/${id}`,
      { method: 'GET' },
      () => mockSkills.find((s) => s.id === id) ?? mockSkills[0],
    );
  },

  create(data: SkillSaveDto): Promise<SkillItem> {
    return call<SkillItem>(
      '/api/v1/skill/skills',
      { method: 'POST', data },
      () => ({
        id: Date.now(),
        status: 'active',
        source: '院内自定义',
        version: 'v1.0.0',
        syncedAt: new Date().toISOString(),
        ...data,
      } as SkillItem),
    );
  },

  update(id: string | number, data: SkillSaveDto): Promise<SkillItem> {
    return call<SkillItem>(
      `/api/v1/skill/skills/${id}`,
      { method: 'PUT', data },
      () => ({
        ...(mockSkills.find((s) => s.id === id) ?? mockSkills[0]),
        ...data,
        id,
      } as SkillItem),
    );
  },

  remove(id: string | number): Promise<void> {
    return call<void>(
      `/api/v1/skill/skills/${id}`,
      { method: 'DELETE' },
      () => undefined as unknown as void,
    );
  },

  subscribe(id: string | number): Promise<void> {
    return call<void>(
      `/api/v1/skill/skills/${id}/_subscribe`,
      { method: 'POST' },
      () => undefined as unknown as void,
    );
  },

  unsubscribe(id: string | number): Promise<void> {
    return call<void>(
      `/api/v1/skill/skills/${id}/_unsubscribe`,
      { method: 'POST' },
      () => undefined as unknown as void,
    );
  },

  async invocations(id: string | number): Promise<SkillInvocationItem[]> {
    const r = await call<unknown>(
      `/api/v1/skill/skills/${id}/invocations`,
      { method: 'GET', params: { page: 1, size: 50 } },
      () => ({ items: [] }),
    );
    if (Array.isArray(r)) return r as SkillInvocationItem[];
    if (r && typeof r === 'object' && Array.isArray((r as { items?: unknown }).items)) {
      return (r as { items: SkillInvocationItem[] }).items;
    }
    return [];
  },

  /** OpenAPI / Swagger 批量导入 · 预览端点 */
  importOpenApiPreview(data: { specUrl?: string; specJson?: string; codePrefix?: string }): Promise<{
    title: string; version: string; baseUrl: string;
    endpoints: Array<{ code: string; name: string; method: string; path: string; summary: string; tag?: string; operationId?: string }>;
  }> {
    return call(
      '/api/v1/skill/skills/_import-openapi/preview',
      { method: 'POST', data },
      () => ({ title: '', version: '', baseUrl: '', endpoints: [] }),
    );
  },
  /** OpenAPI / Swagger 批量导入 · 提交选中端点 */
  importOpenApiSave(data: { baseUrl?: string; endpoints: any[] }): Promise<{ added: number; skipped: number; total: number }> {
    return call(
      '/api/v1/skill/skills/_import-openapi/save',
      { method: 'POST', data },
      () => ({ added: 0, skipped: 0, total: 0 }),
    );
  },

  /** 从外部 Skill 系统拉取最新清单 */
  sync(): Promise<{ added: number; updated: number; total: number }> {
    return call<{ added: number; updated: number; total: number }>(
      '/api/v1/skill/skills/_sync',
      { method: 'POST' },
      () => ({ added: 2, updated: 5, total: mockSkills.length }),
    );
  },

  invoke(id: string | number, payload: Record<string, unknown>): Promise<SkillInvokeResult> {
    return call<SkillInvokeResult>(
      `/api/v1/skill/skills/${id}/_invoke`,
      { method: 'POST', data: payload },
      () => ({
        ok: true,
        statusCode: 200,
        durationMs: 320,
        rawBody: JSON.stringify({ mock: true, echo: payload }),
      }),
    );
  },
};

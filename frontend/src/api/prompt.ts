import { call, callList } from './client';
import type { PromptTemplateItem, PromptVersion } from '@/types';
import { promptTemplates as mockTemplates } from '@/mock/prompts';

/**
 * L6 Prompt 模板 API。
 *
 * 真接口：/api/v1/prompt/templates*
 *   - GET    /api/v1/prompt/templates
 *   - GET    /api/v1/prompt/templates/:id
 *   - POST   /api/v1/prompt/templates
 *   - PUT    /api/v1/prompt/templates/:id
 *   - DELETE /api/v1/prompt/templates/:id
 *   - GET    /api/v1/prompt/templates/:id/versions
 *   - POST   /api/v1/prompt/templates/:id/versions
 *   - POST   /api/v1/prompt/templates/:id/versions/:ver/_activate
 *   - GET    /api/v1/prompt/templates/:id/test-cases
 *   - POST   /api/v1/prompt/templates/:id/test-cases
 *   - POST   /api/v1/prompt/templates/:id/_test
 */

export interface PromptListQuery {
  category?: string;
  keyword?: string;
  page?: number;
  size?: number;
}

export interface PromptSaveDto {
  code: string;
  name: string;
  category: string;
  description?: string;
  systemPrompt?: string;
  content: string;
  outputSchema?: string;
  changelog?: string;
}

export interface PromptVersionSaveDto {
  content: string;
  systemPrompt?: string;
  changelog: string;
  variables?: string[];
}

export interface PromptTestCase {
  id?: string;
  name: string;
  input: Record<string, string>;
  expectedKeywords?: string[];
}

export interface PromptTestRequest {
  version?: number;
  input: Record<string, string>;
  model?: string;
}

export interface PromptTestResult {
  output: string;
  matchedKeywords: string[];
  durationMs: number;
  tokensIn: number;
  tokensOut: number;
}

export const promptApi = {
  list(query?: PromptListQuery): Promise<PromptTemplateItem[]> {
    return callList<PromptTemplateItem>(
      '/api/v1/prompt/templates',
      { method: 'GET', params: query },
      () => mockTemplates,
    );
  },

  get(id: string | number): Promise<PromptTemplateItem> {
    return call<PromptTemplateItem>(
      `/api/v1/prompt/templates/${id}`,
      { method: 'GET' },
      () => mockTemplates.find((t) => t.id === id) ?? mockTemplates[0],
    );
  },

  create(data: PromptSaveDto): Promise<PromptTemplateItem> {
    return call<PromptTemplateItem>(
      '/api/v1/prompt/templates',
      { method: 'POST', data },
      () => ({
        id: String(Date.now()),
        currentVersion: 1.0,
        versions: [{
          version: 1.0, status: 'draft',
          createdAt: new Date().toISOString(), createdBy: '当前用户',
          changelog: data.changelog ?? '初始版本',
          content: data.content,
          systemPrompt: data.systemPrompt,
        }],
        ownerName: '当前用户',
        lastModifiedAt: new Date().toISOString(),
        ...data,
      } as PromptTemplateItem),
    );
  },

  update(id: string | number, data: PromptSaveDto): Promise<PromptTemplateItem> {
    return call<PromptTemplateItem>(
      `/api/v1/prompt/templates/${id}`,
      { method: 'PUT', data },
      () => ({
        ...(mockTemplates.find((t) => t.id === id) ?? mockTemplates[0]),
        ...data,
        id,
        lastModifiedAt: new Date().toISOString(),
      } as PromptTemplateItem),
    );
  },

  remove(id: string | number): Promise<void> {
    return call<void>(
      `/api/v1/prompt/templates/${id}`,
      { method: 'DELETE' },
      () => undefined as unknown as void,
    );
  },

  // ─── versions ──────────────────────────────────────
  listVersions(id: string | number): Promise<PromptVersion[]> {
    return call<PromptVersion[]>(
      `/api/v1/prompt/templates/${id}/versions`,
      { method: 'GET' },
      () => mockTemplates.find((t) => t.id === id)?.versions ?? [],
    );
  },

  createVersion(id: string | number, data: PromptVersionSaveDto): Promise<PromptVersion> {
    return call<PromptVersion>(
      `/api/v1/prompt/templates/${id}/versions`,
      { method: 'POST', data },
      () => {
        const tpl = mockTemplates.find((t) => t.id === id);
        const nextVer = Math.floor((tpl?.currentVersion ?? 1) + 1);
        return {
          version: nextVer,
          status: 'draft',
          createdAt: new Date().toISOString(),
          createdBy: '当前用户',
          changelog: data.changelog,
          content: data.content,
          systemPrompt: data.systemPrompt,
          variables: data.variables,
        };
      },
    );
  },

  activateVersion(id: string | number, version: number, canaryPct?: number): Promise<void> {
    return call<void>(
      `/api/v1/prompt/templates/${id}/versions/${version}/_activate`,
      { method: 'POST', data: { canaryPct } },
      () => undefined as unknown as void,
    );
  },

  rollbackVersion(id: string | number, version: number): Promise<void> {
    return call<void>(
      `/api/v1/prompt/templates/${id}/versions/${version}/_rollback`,
      { method: 'POST' },
    );
  },

  // ─── test cases ────────────────────────────────────
  listTestCases(id: string | number): Promise<PromptTestCase[]> {
    return call<PromptTestCase[]>(
      `/api/v1/prompt/templates/${id}/test-cases`,
      { method: 'GET' },
      () => mockTemplates.find((t) => t.id === id)?.testCases ?? [],
    );
  },

  saveTestCase(id: string | number, data: PromptTestCase): Promise<PromptTestCase> {
    return call<PromptTestCase>(
      `/api/v1/prompt/templates/${id}/test-cases`,
      { method: 'POST', data },
      () => ({ id: data.id ?? `tc-${Date.now()}`, ...data }),
    );
  },

  removeTestCase(id: string | number, caseId: string): Promise<void> {
    return call<void>(
      `/api/v1/prompt/templates/${id}/test-cases/${caseId}`,
      { method: 'DELETE' },
      () => undefined as unknown as void,
    );
  },

  /** 试跑已保存的测试用例：填变量 → 调 LLM */
  runTestCase(id: string | number, caseId: string | number): Promise<PromptTestResult> {
    return call<PromptTestResult>(
      `/api/v1/prompt/templates/${id}/test-cases/${caseId}/_run`,
      { method: 'POST' },
    );
  },
};

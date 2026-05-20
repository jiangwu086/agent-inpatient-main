import { call } from './client';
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
 *   - POST   /api/v1/skill/skills/:id/_test  （调试调用）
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
}

export interface SkillTestRequest {
  input: Record<string, unknown>;
}

export interface SkillTestResult {
  output: unknown;
  durationMs: number;
  status: 'success' | 'failed' | 'timeout';
  errorMessage?: string;
}

export const skillApi = {
  list(query?: SkillListQuery): Promise<SkillItem[]> {
    return call<SkillItem[]>(
      '/api/v1/skill/skills',
      { method: 'GET', params: query },
      () => mockSkills,
    );
  },

  get(id: number): Promise<SkillItem> {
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

  update(id: number, data: SkillSaveDto): Promise<SkillItem> {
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

  remove(id: number): Promise<void> {
    return call<void>(
      `/api/v1/skill/skills/${id}`,
      { method: 'DELETE' },
      () => undefined as unknown as void,
    );
  },

  subscribe(id: number): Promise<void> {
    return call<void>(
      `/api/v1/skill/skills/${id}/_subscribe`,
      { method: 'POST' },
      () => undefined as unknown as void,
    );
  },

  unsubscribe(id: number): Promise<void> {
    return call<void>(
      `/api/v1/skill/skills/${id}/_unsubscribe`,
      { method: 'POST' },
      () => undefined as unknown as void,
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

  test(id: number, data: SkillTestRequest): Promise<SkillTestResult> {
    return call<SkillTestResult>(
      `/api/v1/skill/skills/${id}/_test`,
      { method: 'POST', data },
      () => ({
        output: { mock: true, echo: data.input },
        durationMs: 320,
        status: 'success',
      }),
    );
  },
};

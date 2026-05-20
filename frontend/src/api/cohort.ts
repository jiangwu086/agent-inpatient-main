import { call } from './client';
import type { Cohort, CohortRule, Patient } from '@/types';
import { cohorts as mockCohorts, cohortAgentRuns as mockCohortRuns } from '@/mock/cohorts';
import { patients as mockPatients } from '@/mock/patients';

/**
 * L5 群组 API。
 *
 * 真接口：business-app /api/v1/cohort/cohorts*
 * 切换：VITE_USE_MOCK=true 时走 mockFn，否则走真接口。
 */

export interface CohortListQuery {
  scope?: string;            // mine / sub / dept / all
  type?: 'dynamic' | 'static';
  keyword?: string;
  page?: number;
  size?: number;
}

export interface CohortSaveDto {
  id?: number;
  name: string;
  description?: string;
  type: 'dynamic' | 'static';
  visibility: 'private' | 'department' | 'public';
  refreshInterval?: '1h' | '4h' | '24h' | 'manual';
  rule: CohortRule;
}

export interface CohortRunAgentDto {
  agentId: number;
  triggeredBy?: string;
  note?: string;
}

export interface CohortAgentRunRecord {
  id: number;
  date: string;
  agentName: string;
  agentCategory: string;
  membersTotal: number;
  success: number;
  attention: number;
  triggeredBy: string;
}

export const cohortApi = {
  list(query?: CohortListQuery): Promise<Cohort[]> {
    return call<Cohort[]>(
      '/api/v1/cohort/cohorts',
      { method: 'GET', params: query },
      () => mockCohorts,
    );
  },

  get(id: number): Promise<Cohort> {
    return call<Cohort>(
      `/api/v1/cohort/cohorts/${id}`,
      { method: 'GET' },
      () => mockCohorts.find((c) => c.id === id) ?? mockCohorts[0],
    );
  },

  create(data: CohortSaveDto): Promise<Cohort> {
    return call<Cohort>(
      '/api/v1/cohort/cohorts',
      { method: 'POST', data },
      () => ({
        id: Date.now(),
        memberCount: 0,
        riskDistribution: { high: 0, medium: 0, low: 0, normal: 0 },
        lastRefreshedAt: new Date().toISOString(),
        ownerName: '当前用户',
        ...data,
      } as Cohort),
    );
  },

  update(id: number, data: CohortSaveDto): Promise<Cohort> {
    return call<Cohort>(
      `/api/v1/cohort/cohorts/${id}`,
      { method: 'PUT', data },
      () => ({
        ...(mockCohorts.find((c) => c.id === id) ?? mockCohorts[0]),
        ...data,
        id,
      } as Cohort),
    );
  },

  remove(id: number): Promise<void> {
    return call<void>(
      `/api/v1/cohort/cohorts/${id}`,
      { method: 'DELETE' },
      () => undefined as unknown as void,
    );
  },

  /** 立即按规则重算群组成员 */
  refresh(id: number): Promise<Cohort> {
    return call<Cohort>(
      `/api/v1/cohort/cohorts/${id}/_refresh`,
      { method: 'POST' },
      () => mockCohorts.find((c) => c.id === id) ?? mockCohorts[0],
    );
  },

  /** 立即对该群组运行某个智能体 */
  runAgent(id: number, data: CohortRunAgentDto): Promise<{ batchId: number }> {
    return call<{ batchId: number }>(
      `/api/v1/cohort/cohorts/${id}/_run-agent`,
      { method: 'POST', data },
      () => ({ batchId: Date.now() }),
    );
  },

  /** 订阅 / 取消订阅 */
  subscribe(id: number, subscribed: boolean): Promise<void> {
    return call<void>(
      `/api/v1/cohort/cohorts/${id}/_subscribe`,
      { method: 'POST', data: { subscribed } },
      () => undefined as unknown as void,
    );
  },

  /** 成员列表（详情页用） */
  members(id: number): Promise<Patient[]> {
    return call<Patient[]>(
      `/api/v1/cohort/cohorts/${id}/members`,
      { method: 'GET' },
      () => mockPatients,
    );
  },

  /** 群组累计的智能体执行历史 */
  agentRuns(id: number): Promise<CohortAgentRunRecord[]> {
    return call<CohortAgentRunRecord[]>(
      `/api/v1/cohort/cohorts/${id}/agent-runs`,
      { method: 'GET' },
      () => mockCohortRuns[id] ?? [],
    );
  },
};

import { call, callList } from './client';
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

// 前端 CohortSaveDto (嵌套 rule + 字段名 op) → 后端 CohortCreateRequest (扁平 conditions + 字段 operator)
// 这里负责字段名转换，否则后端 conditions 被反序列化为 null，规则不落库。
function toBackendPayload(data: CohortSaveDto): any {
  const cronMap: Record<string, string> = {
    '1h':  '0 0 * * * *',
    '4h':  '0 0 */4 * * *',
    '24h': '0 0 0 * * *',
    'manual': '',
  };
  return {
    code: (data as any).code,
    name: data.name,
    description: data.description,
    type: data.type,
    visibility: data.visibility,
    refreshCron: data.refreshInterval ? cronMap[data.refreshInterval] : undefined,
    conditions: (data.rule?.conditions ?? []).map((c, i) => ({
      field: c.field,
      fieldDetail: (c as any).fieldDetail,
      operator: (c as any).op ?? (c as any).operator,
      value: (c as any).value,
      logicOp: data.rule?.combine ?? 'AND',
      sortOrder: i,
    })),
  };
}

// 后端 detail (flat conditions + refreshCron) → 前端 Cohort (rule.conditions + refreshInterval)
function fromBackendShape(raw: any): Cohort {
  if (!raw) return raw;
  // 已经是前端格式（mock 兜底）就直接回
  if (raw.rule) return raw as Cohort;
  const conditions = (raw.conditions ?? []).map((c: any) => ({
    id: String(c.id ?? ''),
    field: c.field,
    fieldDetail: c.fieldDetail,
    op: c.operator,
    value: c.value,
  }));
  const combine: 'AND' | 'OR' = (raw.conditions ?? [])[0]?.logicOp === 'OR' ? 'OR' : 'AND';
  const cronReverse: Record<string, '1h' | '4h' | '24h' | 'manual'> = {
    '0 0 * * * *':   '1h',
    '0 0 */4 * * *': '4h',
    '0 0 0 * * *':   '24h',
    '':              'manual',
  };
  // 后端 DTO 字段名其实叫 refreshInterval，但实际存的是 cron string（"0 0 * * * *"）
  // 也可能某些路径返回 refreshCron。两种都试着 reverse map 一下。
  const rawCron = raw.refreshCron ?? raw.refreshInterval;
  let mappedInterval: '1h' | '4h' | '24h' | 'manual' = 'manual';
  if (rawCron != null && cronReverse[rawCron]) mappedInterval = cronReverse[rawCron];
  else if (rawCron === '1h' || rawCron === '4h' || rawCron === '24h' || rawCron === 'manual') mappedInterval = rawCron;
  return {
    ...raw,
    refreshInterval: mappedInterval,
    rule: { combine, conditions },
  } as Cohort;
}

export const cohortApi = {
  async list(query?: CohortListQuery): Promise<Cohort[]> {
    const arr = await callList<any>(
      '/api/v1/cohort/cohorts',
      { method: 'GET', params: query },
      () => mockCohorts,
    );
    return arr.map(fromBackendShape);
  },

  async get(id: number): Promise<Cohort> {
    const raw: any = await call<any>(
      `/api/v1/cohort/cohorts/${id}`,
      { method: 'GET' },
      () => mockCohorts.find((c) => c.id === id) ?? mockCohorts[0],
    );
    return fromBackendShape(raw);
  },

  create(data: CohortSaveDto): Promise<Cohort> {
    return call<Cohort>(
      '/api/v1/cohort/cohorts',
      { method: 'POST', data: toBackendPayload(data) },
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
      { method: 'PUT', data: toBackendPayload(data) },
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

  /** 成员列表（详情页用） — 后端是 PageResult，用 callList 自动拆包成数组 */
  members(id: number | string): Promise<Patient[]> {
    return callList<Patient>(
      `/api/v1/cohort/cohorts/${id}/members?page=1&size=200`,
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

  /** 群组统计分析（Top 5 智能体执行频次 + Top 5 预警类型 + 30天成员趋势）*/
  stats(cohortId: number | string): Promise<{
    agentFreqTop5: Array<{ agentId: string; agentName: string; agentCategory?: string; count: number }>;
    alertTypeTop5: Array<{ category: string; count: number }>;
    memberTrend30d: Array<{ date: string; count: number }>;
  }> {
    return call(`/api/v1/cohort/cohorts/${cohortId}/stats`, { method: 'GET' },
      () => ({ agentFreqTop5: [], alertTypeTop5: [], memberTrend30d: [] }));
  },

  /** 群组订阅者列表 */
  subscribers(cohortId: number | string): Promise<Array<{
    id: string; userId: string; name: string; username?: string; email?: string;
    subscribedAt?: string;
  }>> {
    return call(`/api/v1/cohort/cohorts/${cohortId}/subscribers`, { method: 'GET' }, () => []);
  },

  // ─── 定时执行任务（cohort × N agents × cron）─────
  listSchedules(cohortId: number | string): Promise<Array<{
    id: string; name: string; cron: string; enabled: boolean;
    lastRunAt?: string; createdAt?: string;
    agentIds: (string | number)[];
  }>> {
    return call(`/api/v1/cohort/cohorts/${cohortId}/schedules`, { method: 'GET' }, () => []);
  },
  createSchedule(cohortId: number | string, data: { name: string; cron: string; agentIds: (string | number)[] }): Promise<any> {
    return call(`/api/v1/cohort/cohorts/${cohortId}/schedules`, { method: 'POST', data });
  },
  deleteSchedule(cohortId: number | string, sid: number | string): Promise<void> {
    return call(`/api/v1/cohort/cohorts/${cohortId}/schedules/${sid}`, { method: 'DELETE' });
  },
  toggleSchedule(cohortId: number | string, sid: number | string, enabled: boolean): Promise<void> {
    return call(`/api/v1/cohort/cohorts/${cohortId}/schedules/${sid}/_toggle`, { method: 'POST', data: { enabled } });
  },

  /** 群组单次执行的总报告 — header + 每位成员的 LLM 输出 */
  runReport(cohortId: number | string, runId: number | string): Promise<{
    run: any;
    items: Array<{
      id: string;
      patientId: string;
      patientName: string;
      mrn: string;
      status: 'pending' | 'running' | 'done' | 'failed' | 'skipped' | 'attention';
      startedAt?: string;
      finishedAt?: string;
      errorMessage?: string;
      executionId?: string;
      llmContent?: string;
      createdReviewCount?: number;
      durationMs?: number;
      riskLevel?: 'high' | 'medium' | 'low' | 'normal';
      deptName?: string;
      /** 单人结构化摘要（LLM 输出末尾 ---SUMMARY--- JSON），用于批次聚合，避免给 LLM 再喂 200 份长文 */
      summaryJson?: string;  // 后端原始 JSON 字符串，前端 parse
    }>;
  }> {
    return call(
      `/api/v1/cohort/cohorts/${cohortId}/runs/${runId}/report`,
      { method: 'GET' },
      () => ({ run: {}, items: [] }),
    );
  },
};

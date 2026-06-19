import { call, callList } from './client';
import type {
  AgentItem, AgentGroupItem, AgentGroupNode, AgentGroupEdge, AgentVersion,
  AgentExecutionItem, AgentExecutionDetail,
} from '@/types';
import { agents as mockAgents } from '@/mock/agents';
import { agentGroups as mockGroups, agentGroupRuns as mockGroupRuns } from '@/mock/agent-groups';

/**
 * L6 智能体 / 智能体组 / 执行历史 API。
 *
 * 真接口：
 *   /api/v1/agent/agents*
 *   /api/v1/agent/groups*
 *   /api/v1/agent/executions*
 */

export interface AgentListQuery {
  category?: string;
  status?: string;
  stage?: string;
  keyword?: string;
  page?: number;
  size?: number;
}

export interface AgentSaveDto extends Partial<AgentItem> {
  name: string;
  category: string;
}

export interface AgentVersionSaveDto {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  promptTemplateId?: string | number;
  promptInline?: string;
  inputSchemaJson?: string;
  outputSchemaJson?: string;
  toolsJson?: string;
  changeNote?: string;
}

export interface AgentGroupSaveDto extends Partial<AgentGroupItem> {
  name: string;
  nodes: AgentGroupNode[];
  edges: AgentGroupEdge[];
}

export interface AgentExecutionQuery {
  agentId?: number;
  status?: string;
  trigger?: string;
  from?: string;
  to?: string;
  page?: number;
  size?: number;
  patientId?: number | string;
}

// ─── Agents ────────────────────────────────────────────
export const agentApi = {
  list(query?: AgentListQuery): Promise<AgentItem[]> {
    return callList<AgentItem>(
      '/api/v1/agent/agents',
      { method: 'GET', params: query },
      () => mockAgents,
    );
  },

  get(id: number): Promise<AgentItem> {
    return call<AgentItem>(
      `/api/v1/agent/agents/${id}`,
      { method: 'GET' },
      () => mockAgents.find((a) => a.id === id) ?? mockAgents[0],
    );
  },

  create(data: AgentSaveDto): Promise<AgentItem> {
    return call<AgentItem>(
      '/api/v1/agent/agents',
      { method: 'POST', data },
      () => ({
        id: Date.now(),
        code: data.code ?? `agent_${Date.now()}`,
        currentVersion: 1.0,
        status: 'draft',
        stages: [],
        triggerTypes: [],
        model: 'Qwen2.5-32B-Instruct',
        toolCount: 0,
        invocations7d: 0,
        ...data,
      } as AgentItem),
    );
  },

  update(id: number, data: AgentSaveDto): Promise<AgentItem> {
    return call<AgentItem>(
      `/api/v1/agent/agents/${id}`,
      { method: 'PUT', data },
      () => ({
        ...(mockAgents.find((a) => a.id === id) ?? mockAgents[0]),
        ...data,
        id,
      } as AgentItem),
    );
  },

  remove(id: number): Promise<void> {
    return call<void>(
      `/api/v1/agent/agents/${id}`,
      { method: 'DELETE' },
      () => undefined as unknown as void,
    );
  },

  createVersion(id: number, data: AgentVersionSaveDto): Promise<AgentVersion> {
    return call<AgentVersion>(
      `/api/v1/agent/agents/${id}/versions`,
      { method: 'POST', data },
      () => ({
        version: Date.now(),
        status: 'draft',
        createdAt: new Date().toISOString(),
        createdBy: '当前用户',
        changelog: data.changeNote ?? '编辑器保存版本',
      } as AgentVersion),
    );
  },

  publishVersion(id: number, version: number): Promise<void> {
    return call<void>(
      `/api/v1/agent/agents/${id}/versions/${version}/_publish`,
      { method: 'POST' },
      () => undefined as unknown as void,
    );
  },

  /** 启用 / 暂停 / 灰度 状态切换 */
  setStatus(id: number, status: AgentItem['status'], canaryPct?: number): Promise<AgentItem> {
    return call<AgentItem>(
      `/api/v1/agent/agents/${id}/_status`,
      { method: 'POST', data: { status, canaryPct } },
      () => ({
        ...(mockAgents.find((a) => a.id === id) ?? mockAgents[0]),
        status, canaryPct,
      } as AgentItem),
    );
  },

  /** 版本回滚：把某个旧版本设为 active */
  rollback(id: number, version: number): Promise<void> {
    return call<void>(
      `/api/v1/agent/agents/${id}/versions/${version}/_rollback`,
      { method: 'POST' },
    );
  },

  /** 手动触发一次执行 — 真实调 ai-engine，返回执行摘要 + LLM 完整文本输出（chat 类 agent）*/
  run(id: number | string, data: { input?: unknown; patientId?: number | string; cohortId?: number | string }): Promise<{
    executionId: string;
    agentName?: string;
    patientId?: string | number;
    status: 'completed' | 'failed' | 'queued';
    createdReviewCount?: number;
    durationMs?: number;
    modelCalled?: boolean;
    llmContent?: string;
    errorMessage?: string;
  }> {
    return call(
      `/api/v1/agent/agents/${id}/_run`,
      { method: 'POST', data },
    );
  },
};

// ─── Agent Groups ───────────────────────────────────────
export const agentGroupApi = {
  list(query?: { keyword?: string; status?: string; page?: number; size?: number }): Promise<AgentGroupItem[]> {
    return callList<AgentGroupItem>(
      '/api/v1/agent/groups',
      { method: 'GET', params: query },
      () => mockGroups,
    );
  },
  get(id: number | string): Promise<AgentGroupItem> {
    return call<AgentGroupItem>(
      `/api/v1/agent/groups/${id}`,
      { method: 'GET' },
      () => mockGroups.find((g) => g.id === id) ?? mockGroups[0],
    );
  },

  create(data: AgentGroupSaveDto): Promise<AgentGroupItem> {
    return call<AgentGroupItem>(
      '/api/v1/agent/groups',
      { method: 'POST', data },
      () => ({
        id: Date.now(),
        status: 'draft',
        invocations7d: 0,
        ownerName: '当前用户',
        createdAt: new Date().toISOString(),
        lastModifiedAt: new Date().toISOString(),
        ...data,
      } as AgentGroupItem),
    );
  },

  /** 整体 PUT 替换 DAG（含 nodes / edges 全量）*/
  update(id: number | string, data: AgentGroupSaveDto): Promise<AgentGroupItem> {
    return call<AgentGroupItem>(
      `/api/v1/agent/groups/${id}`,
      { method: 'PUT', data },
      () => ({
        ...(mockGroups.find((g) => g.id === id) ?? mockGroups[0]),
        ...data,
        id,
        lastModifiedAt: new Date().toISOString(),
      } as AgentGroupItem),
    );
  },

  remove(id: number | string): Promise<void> {
    return call<void>(
      `/api/v1/agent/groups/${id}`,
      { method: 'DELETE' },
      () => undefined as unknown as void,
    );
  },

  setStatus(id: number | string, status: AgentGroupItem['status']): Promise<AgentGroupItem> {
    return call<AgentGroupItem>(
      `/api/v1/agent/groups/${id}/_status`,
      { method: 'POST', data: { status } },
      () => ({
        ...(mockGroups.find((g) => g.id === id) ?? mockGroups[0]),
        status,
      } as AgentGroupItem),
    );
  },

  run(id: number | string, data?: { patientId?: number | string; cohortId?: number | string }): Promise<{ batchId: number }> {
    return call<{ batchId: number }>(
      `/api/v1/agent/groups/${id}/_run`,
      { method: 'POST', data },
      () => ({ batchId: Date.now() }),
    );
  },

  /** 智能体组执行历史 */
  runs(id: number | string): Promise<unknown[]> {
    return call<unknown[]>(
      `/api/v1/agent/groups/${id}/runs`,
      { method: 'GET' },
      () => mockGroupRuns[Number(id)] ?? [],
    );
  },
};

// ─── Agent Executions ───────────────────────────────────
export const agentExecutionApi = {
  list(query?: AgentExecutionQuery): Promise<AgentExecutionItem[]> {
    return callList<AgentExecutionItem>(
      '/api/v1/agent/executions',
      { method: 'GET', params: query },
      () => [],
    );
  },

  get(id: string): Promise<AgentExecutionDetail | null> {
    return call<AgentExecutionDetail | null>(
      `/api/v1/agent/executions/${id}`,
      { method: 'GET' },
      () => null,
    );
  },

  /** 软删除一条执行记录（"AI 报告"列表项）*/
  remove(id: string | number): Promise<void> {
    return call<void>(
      `/api/v1/agent/executions/${id}`,
      { method: 'DELETE' },
      () => undefined as unknown as void,
    );
  },

  /** 药师决策（approve / revise / reject）— 落库使刷新后报告归类到对应区 */
  decide(id: string | number, decision: 'approve' | 'revise' | 'reject', reason?: string): Promise<void> {
    return call<void>(
      `/api/v1/agent/executions/${id}/_decision`,
      { method: 'POST', data: { decision, reason } },
      () => undefined as unknown as void,
    );
  },

  /** 取消 / 重试 */
  cancel(id: string): Promise<void> {
    return call<void>(
      `/api/v1/agent/executions/${id}/_cancel`,
      { method: 'POST' },
    );
  },

  retry(id: string): Promise<{ executionId: string }> {
    return call<{ executionId: string }>(
      `/api/v1/agent/executions/${id}/_retry`,
      { method: 'POST' },
    );
  },
};

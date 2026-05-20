import { call } from './client';
import type {
  AgentItem, AgentGroupItem, AgentGroupNode, AgentGroupEdge,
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
}

// ─── Agents ────────────────────────────────────────────
export const agentApi = {
  list(query?: AgentListQuery): Promise<AgentItem[]> {
    return call<AgentItem[]>(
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

  /** 手动触发一次执行 */
  run(id: number, data: { input?: unknown; patientId?: number; cohortId?: number }): Promise<{ executionId: string }> {
    return call<{ executionId: string }>(
      `/api/v1/agent/agents/${id}/_run`,
      { method: 'POST', data },
      () => ({ executionId: `exec-mock-${Date.now()}` }),
    );
  },
};

// ─── Agent Groups ───────────────────────────────────────
export const agentGroupApi = {
  list(query?: { keyword?: string; status?: string; page?: number; size?: number }): Promise<AgentGroupItem[]> {
    return call<AgentGroupItem[]>(
      '/api/v1/agent/groups',
      { method: 'GET', params: query },
      () => mockGroups,
    );
  },

  get(id: number): Promise<AgentGroupItem> {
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
  update(id: number, data: AgentGroupSaveDto): Promise<AgentGroupItem> {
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

  remove(id: number): Promise<void> {
    return call<void>(
      `/api/v1/agent/groups/${id}`,
      { method: 'DELETE' },
      () => undefined as unknown as void,
    );
  },

  setStatus(id: number, status: AgentGroupItem['status']): Promise<AgentGroupItem> {
    return call<AgentGroupItem>(
      `/api/v1/agent/groups/${id}/_status`,
      { method: 'POST', data: { status } },
      () => ({
        ...(mockGroups.find((g) => g.id === id) ?? mockGroups[0]),
        status,
      } as AgentGroupItem),
    );
  },

  run(id: number, data?: { patientId?: number; cohortId?: number }): Promise<{ batchId: number }> {
    return call<{ batchId: number }>(
      `/api/v1/agent/groups/${id}/_run`,
      { method: 'POST', data },
      () => ({ batchId: Date.now() }),
    );
  },

  /** 智能体组执行历史 */
  runs(id: number): Promise<unknown[]> {
    return call<unknown[]>(
      `/api/v1/agent/groups/${id}/runs`,
      { method: 'GET' },
      () => mockGroupRuns[id] ?? [],
    );
  },
};

// ─── Agent Executions ───────────────────────────────────
export const agentExecutionApi = {
  list(query?: AgentExecutionQuery): Promise<AgentExecutionItem[]> {
    return call<AgentExecutionItem[]>(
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

  /** 取消 / 重试 */
  cancel(id: string): Promise<void> {
    return call<void>(
      `/api/v1/agent/executions/${id}/_cancel`,
      { method: 'POST' },
      () => undefined as unknown as void,
    );
  },

  retry(id: string): Promise<{ executionId: string }> {
    return call<{ executionId: string }>(
      `/api/v1/agent/executions/${id}/_retry`,
      { method: 'POST' },
      () => ({ executionId: `exec-retry-${Date.now()}` }),
    );
  },
};

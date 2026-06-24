import { call } from './client';
import type { PageQuery, PageResult } from './types';
import type {
  UserItem,
  UserStatus,
  RoleItem,
  DepartmentItem,
  Permission,
  AuditLogEntryExtended,
  AuditActionCategory,
  AgentExecutionItem,
  AgentExecutionDetail,
  AgentExecutionStatus,
  AgentExecutionTrigger,
} from '@/types';
import {
  adminUsers,
  adminRoles,
  adminDepartments,
  adminPermissions,
  auditLogsFull,
  agentExecutions,
  agentExecutionDetail,
} from '@/mock';

/**
 * L13 组织 / L14 审计 - 用户 / 角色 / 科室 / 权限 / 审计日志 / 智能体执行
 *
 * 真接口路径：/api/v1/iam, /api/v1/agent/executions
 */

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
    if (Array.isArray(v)) {
      for (const it of v) u.append(k, String(it));
    } else {
      u.append(k, String(v));
    }
  }
  const s = u.toString();
  return s ? `?${s}` : '';
}

/* ───────────────────────────── Users ────────────────────────────────── */

export interface UserQuery extends PageQuery {
  status?: UserStatus;
  roleId?: string;
  deptId?: number;
  q?: string;
}

export const userApi = {
  list(query?: UserQuery): Promise<PageResult<UserItem>> {
    return call<PageResult<UserItem>>(
      `/api/v1/iam/users${qs(query)}`,
      { method: 'GET' },
      () => {
        const filtered = adminUsers.filter((u) => {
          if (query?.status && u.status !== query.status) return false;
          if (query?.roleId && !(u.roleIds ?? []).includes(query.roleId)) return false;
          if (query?.deptId && u.primaryDeptId !== query.deptId) return false;
          if (query?.q) {
            const q = query.q.toLowerCase();
            if (!`${u.username}${u.displayName}${u.staffNo ?? ''}${u.email ?? ''}${u.phone ?? ''}`.toLowerCase().includes(q)) return false;
          }
          return true;
        });
        return paginate(filtered, query);
      },
    );
  },

  get(id: number | string): Promise<UserItem> {
    // 不再用 mock 兜底 404：detail 页通过 EmptyState 显示"不存在"
    return call<UserItem>(`/api/v1/iam/users/${id}`, { method: 'GET' });
  },

  create(payload: Partial<UserItem>): Promise<UserItem> {
    return call<UserItem>(
      `/api/v1/iam/users`,
      { method: 'POST', data: payload },
      () => ({ ...adminUsers[0], ...payload, id: Date.now() } as UserItem),
    );
  },

  update(id: number | string, payload: Partial<UserItem>): Promise<UserItem> {
    return call<UserItem>(
      `/api/v1/iam/users/${id}`,
      { method: 'PUT', data: payload },
      () => ({ ...(adminUsers.find((u) => String(u.id) === String(id)) ?? adminUsers[0]), ...payload } as UserItem),
    );
  },

  remove(id: number | string): Promise<void> {
    return call<void>(
      `/api/v1/iam/users/${id}`,
      { method: 'DELETE' },
      () => undefined as unknown as void,
    );
  },

  resetPassword(id: number | string, payload?: { newPassword?: string }): Promise<{ tempPassword?: string }> {
    return call(
      `/api/v1/iam/users/${id}/_reset-password`,
      { method: 'POST', data: payload },
      () => ({ tempPassword: 'Reset@2026' }),
    );
  },

  disable(id: number | string): Promise<UserItem> {
    return call<UserItem>(
      `/api/v1/iam/users/${id}/_disable`,
      { method: 'POST' },
      () => ({ ...(adminUsers.find((u) => String(u.id) === String(id)) ?? adminUsers[0]), status: 'disabled' } as UserItem),
    );
  },

  enable(id: number | string): Promise<UserItem> {
    return call<UserItem>(
      `/api/v1/iam/users/${id}/_enable`,
      { method: 'POST' },
      () => ({ ...(adminUsers.find((u) => String(u.id) === String(id)) ?? adminUsers[0]), status: 'active' } as UserItem),
    );
  },

  /** 管理员强制关闭某用户 MFA（手机+备份码都丢失时的兜底） */
  resetMfa(id: number | string): Promise<void> {
    return call<void>(
      `/api/v1/iam/users/${id}/_reset-mfa`,
      { method: 'POST' },
    );
  },
};

/* ───────────────────────────── Roles ────────────────────────────────── */

export interface RoleQuery extends PageQuery {
  type?: 'system' | 'custom';
  q?: string;
}

export const roleApi = {
  list(query?: RoleQuery): Promise<PageResult<RoleItem>> {
    return call<PageResult<RoleItem>>(
      `/api/v1/iam/roles${qs(query)}`,
      { method: 'GET' },
      () => {
        const filtered = adminRoles.filter((r) => {
          if (query?.type === 'system' && !r.isSystem) return false;
          if (query?.type === 'custom' && r.isSystem) return false;
          if (query?.q && !`${r.code}${r.name}${r.description ?? ''}`.toLowerCase().includes(query.q.toLowerCase())) return false;
          return true;
        });
        return paginate(filtered, query);
      },
    );
  },

  get(id: string | number): Promise<RoleItem> {
    // 不再用 mock 兜底，让 detail 页 EmptyState 处理 404
    return call<RoleItem>(`/api/v1/iam/roles/${id}`, { method: 'GET' });
  },

  create(payload: Partial<RoleItem>): Promise<RoleItem> {
    return call<RoleItem>(
      `/api/v1/iam/roles`,
      { method: 'POST', data: payload },
      () => ({ ...adminRoles[0], ...payload, id: `r-${Date.now()}` } as RoleItem),
    );
  },

  update(id: string | number, payload: Partial<RoleItem>): Promise<RoleItem> {
    return call<RoleItem>(
      `/api/v1/iam/roles/${id}`,
      { method: 'PUT', data: payload },
      () => ({ ...(adminRoles.find((r) => String(r.id) === String(id)) ?? adminRoles[0]), ...payload } as RoleItem),
    );
  },

  remove(id: string | number): Promise<void> {
    return call<void>(
      `/api/v1/iam/roles/${id}`,
      { method: 'DELETE' },
      () => undefined as unknown as void,
    );
  },

  duplicate(id: string | number, payload?: { name?: string; code?: string }): Promise<RoleItem> {
    return call<RoleItem>(
      `/api/v1/iam/roles/${id}/_duplicate`,
      { method: 'POST', data: payload },
      () => {
        const src = adminRoles.find((r) => String(r.id) === String(id)) ?? adminRoles[0];
        return { ...src, id: `r-${Date.now()}`, code: payload?.code ?? `${src.code}_copy`, name: payload?.name ?? `${src.name} 副本`, isSystem: false } as RoleItem;
      },
    );
  },
};

/* ───────────────────────────── Permissions ──────────────────────────── */

export const permissionApi = {
  list(): Promise<Permission[]> {
    return call<Permission[]>(
      `/api/v1/iam/permissions`,
      { method: 'GET' },
      () => adminPermissions,
    );
  },
};

/* ───────────────────────────── Departments ──────────────────────────── */

export const deptApi = {
  tree(): Promise<DepartmentItem[]> {
    return call<DepartmentItem[]>(
      `/api/v1/iam/depts/tree`,
      { method: 'GET' },
      () => adminDepartments,
    );
  },

  list(): Promise<DepartmentItem[]> {
    return call<DepartmentItem[]>(
      `/api/v1/iam/depts`,
      { method: 'GET' },
      () => adminDepartments,
    );
  },

  get(id: number | string): Promise<DepartmentItem> {
    return call<DepartmentItem>(
      `/api/v1/iam/depts/${id}`,
      { method: 'GET' },
      () => adminDepartments.find((d) => String(d.id) === String(id)) ?? adminDepartments[0],
    );
  },

  create(payload: Partial<DepartmentItem>): Promise<DepartmentItem> {
    return call<DepartmentItem>(
      `/api/v1/iam/depts`,
      { method: 'POST', data: payload },
      () => ({ ...adminDepartments[0], ...payload, id: Date.now() } as DepartmentItem),
    );
  },

  update(id: number | string, payload: Partial<DepartmentItem>): Promise<DepartmentItem> {
    return call<DepartmentItem>(
      `/api/v1/iam/depts/${id}`,
      { method: 'PUT', data: payload },
      () => ({ ...(adminDepartments.find((d) => String(d.id) === String(id)) ?? adminDepartments[0]), ...payload } as DepartmentItem),
    );
  },

  remove(id: number | string): Promise<void> {
    return call<void>(
      `/api/v1/iam/depts/${id}`,
      { method: 'DELETE' },
      () => undefined as unknown as void,
    );
  },
};

/* ───────────────────────────── Audit Logs ──────────────────────────── */

export interface AuditLogQuery extends PageQuery {
  category?: AuditActionCategory;
  userName?: string;
  resourceType?: string;
  from?: string;
  to?: string;
  q?: string;
}

export const auditApi = {
  list(query?: AuditLogQuery): Promise<PageResult<AuditLogEntryExtended>> {
    return call<PageResult<AuditLogEntryExtended>>(
      `/api/v1/audit-logs${qs(query)}`,
      { method: 'GET' },
      () => {
        const filtered = auditLogsFull.filter((e) => {
          if (query?.category && e.category !== query.category) return false;
          if (query?.userName && e.userName !== query.userName) return false;
          if (query?.resourceType && e.resourceType !== query.resourceType) return false;
          if (query?.from && new Date(e.occurredAt).getTime() < new Date(query.from).getTime()) return false;
          if (query?.to && new Date(e.occurredAt).getTime() > new Date(query.to).getTime()) return false;
          if (query?.q) {
            const q = query.q.toLowerCase();
            if (!`${e.action}${e.userName}${e.resourceType}${e.detail ?? ''}`.toLowerCase().includes(q)) return false;
          }
          return true;
        });
        return paginate(filtered, query);
      },
    );
  },

  get(id: number | string): Promise<AuditLogEntryExtended> {
    return call<AuditLogEntryExtended>(
      `/api/v1/audit-logs/${id}`,
      { method: 'GET' },
      () => auditLogsFull.find((e) => String(e.id) === String(id)) ?? auditLogsFull[0],
    );
  },
};

/* ───────────────────────────── Agent Executions ────────────────────── */

export interface AuditAgentExecutionQuery extends PageQuery {
  status?: AgentExecutionStatus;
  trigger?: AgentExecutionTrigger;
  agentId?: number;
  from?: string;
  to?: string;
  q?: string;
}

/**
 * L14 审计视角的 Agent 执行历史（mock 走完整 list）
 * 与 agent.ts 的 agentExecutionApi 区分：那个是给 Workbench 用的精简版
 */
export const auditExecutionApi = {
  list(query?: AuditAgentExecutionQuery): Promise<PageResult<AgentExecutionItem>> {
    return call<PageResult<AgentExecutionItem>>(
      `/api/v1/agent/executions${qs(query)}`,
      { method: 'GET' },
      () => {
        const filtered = agentExecutions.filter((e) => {
          if (query?.status && e.status !== query.status) return false;
          if (query?.trigger && e.trigger !== query.trigger) return false;
          if (query?.agentId && e.agentId !== query.agentId) return false;
          if (query?.from && new Date(e.startedAt).getTime() < new Date(query.from).getTime()) return false;
          if (query?.to && new Date(e.startedAt).getTime() > new Date(query.to).getTime()) return false;
          if (query?.q) {
            const q = query.q.toLowerCase();
            if (!`${e.agentName}${e.id}${e.patientName ?? ''}${e.triggeredBy ?? ''}`.toLowerCase().includes(q)) return false;
          }
          return true;
        });
        return paginate(filtered, query);
      },
    );
  },

  get(id: number | string): Promise<AgentExecutionDetail> {
    return call<AgentExecutionDetail>(
      `/api/v1/agent/executions/${id}`,
      { method: 'GET' },
      () => {
        const found = agentExecutions.find((e) => String(e.id) === String(id));
        if (found && String(agentExecutionDetail.id) !== String(found.id)) {
          return { ...agentExecutionDetail, ...found } as AgentExecutionDetail;
        }
        return agentExecutionDetail;
      },
    );
  },
};

import { call } from './client';
import type { PageResult } from './types';
import type {
  TodoTask,
  DashboardSummary,
  PrescriptionReview,
} from '@/types';

import {
  todoTasks as mockTodoTasks,
  dashboardSummary as mockDashboardSummary,
  prescriptionReviews as mockPrescriptionReviews,
} from '@/mock';

/**
 * 工作台 / 业务待办 API
 *
 * 真接口：business-app /api/v1/workbench/*
 * Mock 兜底：使用 @/mock 中的对应数据
 *
 * 统一响应包装由 client 拦截器解开（Result.data）；
 * 列表分页接口返回 PageResult<T>（{items, total, page, size, totalPages}）。
 */

export interface WorkbenchPageParams {
  page?: number;
  size?: number;
  q?: string;
}

// ─── Dashboard ────────────────────────────────────────────────
export const dashboardApi = {
  summary(): Promise<DashboardSummary> {
    return call<DashboardSummary>(
      '/api/v1/workbench/dashboard/summary',
      { method: 'GET' },
      () => mockDashboardSummary,
    );
  },
};

// ─── Todo Task ────────────────────────────────────────────────
export const taskApi = {
  list(params?: WorkbenchPageParams): Promise<PageResult<TodoTask>> {
    return call<PageResult<TodoTask>>(
      '/api/v1/workbench/todo-tasks',
      { method: 'GET', params },
      () => ({
        items: mockTodoTasks,
        total: mockTodoTasks.length,
        page: 1,
        size: mockTodoTasks.length,
        totalPages: 1,
      }),
    );
  },
};

// ─── Prescription Review ──────────────────────────────────────
export interface PrescriptionReviewListParams extends WorkbenchPageParams {
  status?: string;
  riskLevel?: string;
  deptName?: string;
}

export const prescriptionApi = {
  list(params?: PrescriptionReviewListParams): Promise<PageResult<PrescriptionReview>> {
    return call<PageResult<PrescriptionReview>>(
      '/api/v1/workbench/prescription-reviews',
      { method: 'GET', params },
      () => ({
        items: mockPrescriptionReviews,
        total: mockPrescriptionReviews.length,
        page: 1,
        size: mockPrescriptionReviews.length,
        totalPages: 1,
      }),
    );
  },
  detail(id: number): Promise<PrescriptionReview> {
    return call<PrescriptionReview>(
      `/api/v1/workbench/prescription-reviews/${id}`,
      { method: 'GET' },
      () => mockPrescriptionReviews.find((r) => r.id === id) ?? mockPrescriptionReviews[0],
    );
  },
  approve(id: number, body?: { note?: string }): Promise<void> {
    return call<void>(
      `/api/v1/workbench/prescription-reviews/${id}/_approve`,
      { method: 'POST', data: body },
      () => undefined,
    );
  },
  amend(id: number, body?: { note?: string }): Promise<void> {
    return call<void>(
      `/api/v1/workbench/prescription-reviews/${id}/_amend`,
      { method: 'POST', data: body },
      () => undefined,
    );
  },
  reject(id: number, body?: { note?: string }): Promise<void> {
    return call<void>(
      `/api/v1/workbench/prescription-reviews/${id}/_reject`,
      { method: 'POST', data: body },
      () => undefined,
    );
  },
  batchApprove(ids: number[]): Promise<void> {
    return call<void>(
      '/api/v1/workbench/prescription-reviews/_batch-approve',
      { method: 'POST', data: { ids } },
      () => undefined,
    );
  },
  batchReject(ids: number[]): Promise<void> {
    return call<void>(
      '/api/v1/workbench/prescription-reviews/_batch-reject',
      { method: 'POST', data: { ids } },
      () => undefined,
    );
  },
};

// ─── Monitoring ───────────────────────────────────────────────
export interface MonitoringTaskDto {
  id: number;
  patientId: number;
  patientName: string;
  bedNo: string;
  deptName: string;
  taskTitle: string;
  cohortName?: string;
  assignedAt: string;
  sla?: string;
  riskLevel?: string;
  status?: string;
}

export const monitoringTaskApi = {
  list(params?: WorkbenchPageParams & { riskLevel?: string; cohort?: string; status?: string }): Promise<PageResult<MonitoringTaskDto>> {
    return call<PageResult<MonitoringTaskDto>>(
      '/api/v1/workbench/monitoring-tasks',
      { method: 'GET', params },
      () => ({ items: [], total: 0, page: 1, size: 0, totalPages: 0 }),
    );
  },
};

// ─── ADR ──────────────────────────────────────────────────────
export interface AdrReportDto {
  id: number;
  patient: string;
  bed: string;
  drug: string;
  reaction: string;
  severity: 'mild' | 'moderate' | 'severe';
  causality: string;
  reporter: string;
  status: 'pending_followup' | 'submitted_national' | 'closed';
  reportedAt: string;
}

export const adrApi = {
  list(params?: WorkbenchPageParams & { severity?: string; status?: string }): Promise<PageResult<AdrReportDto>> {
    return call<PageResult<AdrReportDto>>(
      '/api/v1/workbench/adr-reports',
      { method: 'GET', params },
      () => ({ items: [], total: 0, page: 1, size: 0, totalPages: 0 }),
    );
  },
};

// ─── Discharge Education ──────────────────────────────────────
export interface DischargeEduDto {
  id: number;
  patient: string;
  bed: string;
  age: number;
  dischargeDate: string;
  drugCount: number;
  status: 'pending' | 'generated' | 'delivered';
  languageLevel: 'basic' | 'intermediate' | 'advanced';
  primaryDx: string;
  channels?: string[];
}

export const dischargeApi = {
  list(params?: WorkbenchPageParams & { status?: string }): Promise<PageResult<DischargeEduDto>> {
    return call<PageResult<DischargeEduDto>>(
      '/api/v1/workbench/discharge-education',
      { method: 'GET', params },
      () => ({ items: [], total: 0, page: 1, size: 0, totalPages: 0 }),
    );
  },
};

// ─── Runs ─────────────────────────────────────────────────────
export interface RunCreateDto {
  patientSource: 'single' | 'multiple' | 'cohort';
  patientIds?: number[];
  cohortId?: number;
  agentSource: 'single' | 'multiple' | 'group';
  agentIds?: number[];
  agentGroupId?: number;
  mode?: 'sync' | 'async';
  priority?: 'high' | 'normal' | 'low';
  notify?: boolean;
}

export interface RunCreateResult {
  runId: string;
  totalTasks: number;
}

export const runApi = {
  create(dto: RunCreateDto): Promise<RunCreateResult> {
    return call<RunCreateResult>(
      '/api/v1/runs',
      { method: 'POST', data: dto },
      () => ({
        runId: 'mock-run-' + Date.now(),
        totalTasks: (dto.patientIds?.length ?? (dto.cohortId ? 1 : 0)) *
                    ((dto.agentIds?.length ?? (dto.agentGroupId ? 1 : 0)) || 1),
      }),
    );
  },
};

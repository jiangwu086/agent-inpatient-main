// 6 个药师角色 profile —— 决定工作台的默认布局、bucket、scope
import type { ReactNode } from 'react';

export type LayoutMode = 'inbox' | 'dashboard';

export interface QuickAccessItem {
  label: string;
  link: string;
  count?: number | string;
}

export interface RoleProfile {
  id: string;
  name: string;
  shortName: string;       // 切换器显示
  description: string;
  defaultBucket: string;            // 默认进哪个分类
  visibleBuckets: string[];         // 可见的 bucket 集合
  scope: { label: string; detail?: string };  // 任务源边界
  layoutMode: LayoutMode;           // inbox（三栏）或 dashboard（概览）
  defaultRiskFilter?: string[];     // 默认风险过滤
  quickAccess: QuickAccessItem[];   // 左栏快捷入口
}

export const roleProfiles: RoleProfile[] = [
  {
    id: 'pharmacist',
    name: '药师',
    shortName: '药师',
    description: '审方 / 监护 / 会诊 / 出院教育 / 审报告 一站式工作台',
    defaultBucket: 'all',
    visibleBuckets: ['all', 'review', 'monitor', 'ward', 'discharge', 'report'],
    scope: { label: '我负责的患者', detail: '可在筛选器扩到全院' },
    layoutMode: 'inbox',
    quickAccess: [
      { label: '我的患者',  link: '/patients',  count: '—' },
      { label: '我的群组',  link: '/cohorts',   count: '—' },
      { label: '本周报告',  link: '/reports',   count: '—' },
      { label: '知识库',    link: '/knowledge', count: '—' },
    ],
  },
  {
    id: 'director',
    name: '药事主任 / 质控',
    shortName: '药事主任',
    description: '全院药事管理 · 指标看板 · 月度报表',
    defaultBucket: 'all',
    visibleBuckets: ['all', 'report'],
    scope: { label: '全院', detail: '— 病区 · — 药师' },
    layoutMode: 'dashboard',
    quickAccess: [
      { label: '科室概览',   link: '/admin/overview', count: '—' },
      { label: '月度报表',   link: '/reports',         count: '—' },
      { label: '审计日志',   link: '/admin/audit',     count: '—' },
    ],
  },
];

export const defaultRoleId = 'pharmacist';

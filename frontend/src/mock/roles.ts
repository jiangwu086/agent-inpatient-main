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
    id: 'ward_pharmacist',
    name: '病区临床药师',
    shortName: '病区药师',
    description: '心血管内科 + ICU · 查房 / 会诊 / 教育 / 监护',
    defaultBucket: 'all',
    visibleBuckets: ['all', 'review', 'monitor', 'ward', 'discharge', 'report'],
    scope: { label: '心血管内科 + ICU', detail: '24 床位' },
    layoutMode: 'inbox',
    quickAccess: [
      { label: '我的患者',  link: '/patients', count: 8 },
      { label: '我的群组',  link: '/cohorts',  count: 5 },
      { label: '本周报告',  link: '/reports',  count: 12 },
    ],
  },
  {
    id: 'central_pharmacy',
    name: '中心药房审方药师',
    shortName: '中心审方',
    description: '全院 HIS 医嘱实时审核 · 当班 inbox 模式',
    defaultBucket: 'review',
    visibleBuckets: ['all', 'review', 'report'],
    scope: { label: '全院待审医嘱', detail: '5 病区 · 24h 滚动' },
    layoutMode: 'inbox',
    quickAccess: [
      { label: '今日已审',     link: '/prescription-review?status=done', count: 142 },
      { label: '批量审方',     link: '/runs/new',                         count: '—' },
      { label: '抗菌药指南库', link: '/knowledge',                        count: 124 },
    ],
  },
  {
    id: 'icu_pharmacist',
    name: 'ICU 药师',
    shortName: 'ICU 药师',
    description: 'ICU 危重患者监护 · TDM 解读 · 抗菌药调整',
    defaultBucket: 'monitor',
    visibleBuckets: ['all', 'monitor', 'review', 'ward', 'report'],
    scope: { label: 'ICU 在院患者', detail: '12 床位' },
    layoutMode: 'inbox',
    defaultRiskFilter: ['high', 'medium'],
    quickAccess: [
      { label: 'TDM 待解读', link: '/monitoring',     count: 4 },
      { label: '危急值',      link: '/monitoring',     count: 1 },
      { label: 'ICU 患者',    link: '/patients',       count: 12 },
    ],
  },
  {
    id: 'antimicrobial_specialist',
    name: '抗菌药物专管',
    shortName: '抗菌药专管',
    description: '特殊使用级抗菌药审批 · 月度合理性点评',
    defaultBucket: 'review',
    visibleBuckets: ['all', 'review', 'report'],
    scope: { label: '全院 · 抗菌药', detail: '特殊使用级 + 限制级' },
    layoutMode: 'inbox',
    quickAccess: [
      { label: '本月点评进度',  link: '/reports?type=special_review', count: '68%' },
      { label: '抗菌药指南',    link: '/knowledge',                    count: 124 },
      { label: 'DDD 强度报表',  link: '/reports',                      count: '—' },
    ],
  },
  {
    id: 'outpatient_pharmacist',
    name: '药学门诊 / 慢病管理',
    shortName: '门诊药师',
    description: '出院教育 · MTM · 慢病随访',
    defaultBucket: 'discharge',
    visibleBuckets: ['all', 'discharge', 'ward', 'report'],
    scope: { label: '门诊 + 院外随访', detail: '在管 156 人' },
    layoutMode: 'inbox',
    quickAccess: [
      { label: '今日随访',  link: '/discharge-education',  count: 6 },
      { label: 'MTM 患者', link: '/patients',              count: 15 },
      { label: '本周教育', link: '/discharge-education',   count: 8 },
    ],
  },
  {
    id: 'director',
    name: '药事主任 / 质控',
    shortName: '药事主任',
    description: '全院药事管理 · 指标看板 · 月度报表',
    defaultBucket: 'all',
    visibleBuckets: ['all', 'report'],
    scope: { label: '全院', detail: '5 病区 · 8 药师' },
    layoutMode: 'dashboard',     // 不一样：是概览不是 inbox
    quickAccess: [
      { label: '科室概览',   link: '/admin/overview', count: '—' },
      { label: '月度报表',   link: '/reports',         count: 5 },
      { label: '审计日志',   link: '/admin/audit',     count: '—' },
    ],
  },
];

export const defaultRoleId = 'ward_pharmacist';

import {
  DashboardOutlined, UserOutlined, MedicineBoxOutlined, MonitorOutlined,
  AlertOutlined, FileTextOutlined,
  RobotOutlined, ApartmentOutlined, TeamOutlined, BookOutlined,
  ApiOutlined, DatabaseOutlined, SafetyOutlined, AuditOutlined,
  SettingOutlined,
  // 临床药学服务
  ScheduleOutlined, ExperimentOutlined, FundOutlined, SwapOutlined, ProfileOutlined,
  // 患者教育
  ReadOutlined, HeartOutlined, MessageOutlined, IdcardOutlined,
  // 点评
  AuditOutlined as AuditIcon, FileSearchOutlined, FormOutlined, ControlOutlined,
  // 药品评价
  GoldOutlined, PlusCircleOutlined, DeleteOutlined, StarOutlined,
  // 药事管控
  ShoppingOutlined, MedicineBoxOutlined as MedIcon, BarChartOutlined, ClockCircleOutlined,
  // ADR
  WarningOutlined, RadarChartOutlined, ThunderboltOutlined,
} from '@ant-design/icons';
import type { ReactNode } from 'react';
import { createElement } from 'react';

export interface MenuConfig {
  key: string;
  label: string;
  icon?: ReactNode;
  path?: string;
  children?: MenuConfig[];
  permission?: string;
}

const ic = (c: any) => createElement(c);

export const menuConfig: MenuConfig[] = [
  // ============ 我的工作台 ============
  {
    key: 'home',
    label: '我的工作台',
    icon: ic(DashboardOutlined),
    children: [
      { key: 'dashboard', label: '工作台首页', path: '/dashboard',    icon: ic(DashboardOutlined) },
      { key: 'patients',  label: '我的患者',   path: '/patients',     icon: ic(UserOutlined) },
    ],
  },

  // ============ Ⓐ 临床药学服务（MVP 核心）============
  {
    key: 'clinical',
    label: '临床药学服务',
    icon: ic(MedicineBoxOutlined),
    children: [
      { key: 'prescription-review', label: '审方工作台',     path: '/prescription-review', icon: ic(MedicineBoxOutlined) },
      { key: 'pharmacy-round',      label: '药学查房',       path: '/pharmacy-round',      icon: ic(ScheduleOutlined) },
      { key: 'monitoring',          label: '用药监护',       path: '/monitoring',          icon: ic(MonitorOutlined) },
      { key: 'consultations',       label: '药学会诊',       path: '/consultations',       icon: ic(SwapOutlined) },
      { key: 'individualized',      label: '用药方案优化',   path: '/individualized',      icon: ic(ExperimentOutlined) },
      { key: 'reconciliation',      label: '用药重整',       path: '/reconciliation',      icon: ic(ProfileOutlined) },
    ],
  },

  // ============ Ⓑ 用药安全 ============
  {
    key: 'safety',
    label: '用药安全',
    icon: ic(AlertOutlined),
    children: [
      { key: 'adverse-events', label: 'ADR 监测上报',     path: '/adverse-events',      icon: ic(WarningOutlined) },
      { key: 'adr-signals',    label: 'ADR 风险信号',     path: '/adr-signals',         icon: ic(RadarChartOutlined) },
      { key: 'critical-values',label: '危急值响应',       path: '/critical-values',     icon: ic(ThunderboltOutlined) },
    ],
  },

  // ============ Ⓒ 患者教育与随访 ============
  {
    key: 'education',
    label: '患者教育与随访',
    icon: ic(ReadOutlined),
    children: [
      { key: 'discharge-education',  label: '出院用药教育',  path: '/discharge-education',  icon: ic(ReadOutlined) },
      { key: 'chronic-followup',     label: '慢病随访',      path: '/chronic-followup',     icon: ic(HeartOutlined) },
      { key: 'outpatient-consult',   label: '门诊用药咨询',  path: '/outpatient-consult',   icon: ic(MessageOutlined) },
      { key: 'pharmacy-clinic',      label: '药学门诊',      path: '/pharmacy-clinic',      icon: ic(IdcardOutlined) },
    ],
  },

  // ============ Ⓓ 处方医嘱点评 ============
  {
    key: 'review',
    label: '处方医嘱点评',
    icon: ic(FileSearchOutlined),
    children: [
      { key: 'prescription-audit',      label: '处方点评',        path: '/prescription-audit',     icon: ic(AuditIcon) },
      { key: 'medication-order-audit',  label: '医嘱点评',        path: '/medication-order-audit', icon: ic(FormOutlined) },
      { key: 'tcm-audit',               label: '中药点评',        path: '/tcm-audit',              icon: ic(FormOutlined) },
      { key: 'pre-audit-rules',         label: '前置审核规则',    path: '/pre-audit-rules',        icon: ic(ControlOutlined) },
    ],
  },

  // ============ Ⓔ 药品评价管理 ============
  {
    key: 'drug-evaluation',
    label: '药品评价管理',
    icon: ic(GoldOutlined),
    children: [
      { key: 'drug-comprehensive', label: '药品综合评价', path: '/drug-evaluation',     icon: ic(StarOutlined) },
      { key: 'new-drug',           label: '新药引进评估', path: '/new-drug',            icon: ic(PlusCircleOutlined) },
      { key: 'drug-phaseout',      label: '药品淘汰清退', path: '/drug-phaseout',       icon: ic(DeleteOutlined) },
      { key: 'tcm-evaluation',     label: '中药临床评价', path: '/tcm-evaluation',      icon: ic(StarOutlined) },
    ],
  },

  // ============ Ⓕ 药事管控 ============
  {
    key: 'governance',
    label: '药事管控',
    icon: ic(BarChartOutlined),
    children: [
      { key: 'centralized-procurement', label: '集采药品管理', path: '/centralized-procurement', icon: ic(ShoppingOutlined) },
      { key: 'essential-medication',    label: '基药/医保评价', path: '/essential-medication',   icon: ic(MedIcon) },
      { key: 'drg-control',             label: 'DRG/DIP 管控', path: '/drg-control',            icon: ic(BarChartOutlined) },
      { key: 'drug-expiry',             label: '药品有效期监管', path: '/drug-expiry',           icon: ic(ClockCircleOutlined) },
    ],
  },

  // ============ Ⓖ 智能体平台 ============
  {
    key: 'agent-platform',
    label: '智能体平台',
    icon: ic(RobotOutlined),
    children: [
      { key: 'agents',       label: '智能体',     path: '/agents',         icon: ic(RobotOutlined) },
      { key: 'agent-groups', label: '智能体组',   path: '/agent-groups',   icon: ic(ApartmentOutlined) },
      { key: 'cohorts',      label: '患者群组',   path: '/cohorts',        icon: ic(TeamOutlined) },
      { key: 'reports',      label: '报告中心',   path: '/reports',        icon: ic(FileTextOutlined) },
      { key: 'knowledge',    label: '知识库',     path: '/knowledge',      icon: ic(BookOutlined) },
      { key: 'prompts',      label: 'Prompt 模板', path: '/prompts',       icon: ic(FileTextOutlined) },
      { key: 'skills',       label: 'Skill 库',   path: '/skills',         icon: ic(ApiOutlined) },
    ],
  },

  // ============ Ⓗ 管理后台 ============
  {
    key: 'admin',
    label: '管理后台',
    icon: ic(SettingOutlined),
    children: [
      {
        key: 'data-access', label: '数据接入', icon: ic(DatabaseOutlined),
        children: [
          { key: 'connectors',     label: 'Connector',  path: '/admin/connectors' },
          { key: 'mappings',       label: 'Mapping',    path: '/admin/mappings' },
          { key: 'dictionaries',   label: '字典对齐',   path: '/admin/dictionaries' },
          { key: 'data-quality',   label: '数据质量',   path: '/admin/data-quality' },
          { key: 'data-import',    label: '历史回灌',   path: '/admin/data-import' },
        ],
      },
      {
        key: 'org', label: '组织', icon: ic(TeamOutlined),
        children: [
          { key: 'users', label: '用户', path: '/admin/users' },
          { key: 'roles', label: '角色权限', path: '/admin/roles' },
          { key: 'depts', label: '科室', path: '/admin/depts' },
        ],
      },
      {
        key: 'audit', label: '审计', icon: ic(AuditOutlined),
        children: [
          { key: 'audit-logs',      label: '审计日志',      path: '/admin/audit-logs' },
          { key: 'agent-executions',label: 'Agent 执行历史', path: '/admin/agent-executions' },
        ],
      },
      {
        key: 'system', label: '系统', icon: ic(SafetyOutlined),
        children: [
          { key: 'settings',   label: '系统设置', path: '/admin/settings' },
          { key: 'monitoring', label: '监控',     path: '/admin/monitoring' },
        ],
      },
    ],
  },
];

export function flattenPaths(items: MenuConfig[]): MenuConfig[] {
  const result: MenuConfig[] = [];
  function walk(arr: MenuConfig[]) {
    for (const item of arr) {
      if (item.path) result.push(item);
      if (item.children) walk(item.children);
    }
  }
  walk(items);
  return result;
}

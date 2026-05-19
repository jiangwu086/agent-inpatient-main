import {
  DashboardOutlined, UserOutlined, MedicineBoxOutlined, MonitorOutlined,
  AlertOutlined, FileTextOutlined, BarChartOutlined,
  RobotOutlined, ApartmentOutlined, TeamOutlined, BookOutlined,
  ApiOutlined, DatabaseOutlined, SafetyOutlined, AuditOutlined,
  SettingOutlined, BellOutlined,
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
  badge?: number | string;
}

export const menuConfig: MenuConfig[] = [
  {
    key: 'workbench',
    label: '药师工作台',
    icon: createElement(DashboardOutlined),
    children: [
      { key: 'dashboard',           label: '工作台首页',     path: '/dashboard',              icon: createElement(DashboardOutlined) },
      { key: 'patients',            label: '我的患者',       path: '/patients',               icon: createElement(UserOutlined) },
      { key: 'prescription-review', label: '审方工作台',     path: '/prescription-review',    icon: createElement(MedicineBoxOutlined), badge: 12 },
      { key: 'monitoring',          label: '用药监护',       path: '/monitoring',             icon: createElement(MonitorOutlined) },
      { key: 'adr',                 label: '不良反应',       path: '/adverse-events',         icon: createElement(AlertOutlined) },
      { key: 'discharge',           label: '出院教育',       path: '/discharge-education',    icon: createElement(FileTextOutlined) },
      { key: 'reports',             label: '我的报告',       path: '/reports',                icon: createElement(BarChartOutlined) },
    ],
  },
  {
    key: 'agent',
    label: '智能体与知识库',
    icon: createElement(RobotOutlined),
    children: [
      { key: 'agents',         label: '智能体',     path: '/agents',         icon: createElement(RobotOutlined) },
      { key: 'agent-groups',   label: '智能体组',   path: '/agent-groups',   icon: createElement(ApartmentOutlined) },
      { key: 'cohorts',        label: '患者群组',   path: '/cohorts',        icon: createElement(TeamOutlined) },
      { key: 'knowledge',      label: '知识库',     path: '/knowledge',      icon: createElement(BookOutlined) },
      { key: 'prompts',        label: 'Prompt 模板', path: '/prompts',       icon: createElement(FileTextOutlined) },
      { key: 'skills',         label: 'Skill 库',   path: '/skills',         icon: createElement(ApiOutlined) },
    ],
  },
  {
    key: 'admin',
    label: '管理后台',
    icon: createElement(SettingOutlined),
    children: [
      {
        key: 'data-access', label: '数据接入', icon: createElement(DatabaseOutlined),
        children: [
          { key: 'connectors',     label: 'Connector',  path: '/admin/connectors' },
          { key: 'mappings',       label: 'Mapping 配置', path: '/admin/mappings' },
          { key: 'dictionaries',   label: '字典对齐',     path: '/admin/dictionaries' },
          { key: 'data-quality',   label: '数据质量',     path: '/admin/data-quality' },
          { key: 'data-import',    label: '历史回灌',     path: '/admin/data-import' },
        ],
      },
      {
        key: 'org', label: '组织', icon: createElement(TeamOutlined),
        children: [
          { key: 'users', label: '用户',     path: '/admin/users' },
          { key: 'roles', label: '角色权限', path: '/admin/roles' },
          { key: 'depts', label: '科室',     path: '/admin/depts' },
        ],
      },
      {
        key: 'audit', label: '审计', icon: createElement(AuditOutlined),
        children: [
          { key: 'audit-logs',      label: '审计日志',     path: '/admin/audit-logs' },
          { key: 'agent-executions',label: 'Agent 执行历史', path: '/admin/agent-executions' },
        ],
      },
      {
        key: 'system', label: '系统', icon: createElement(SafetyOutlined),
        children: [
          { key: 'settings',  label: '系统设置', path: '/admin/settings' },
          { key: 'monitoring',label: '监控',     path: '/admin/monitoring' },
        ],
      },
    ],
  },
];

// 扁平化路径列表，用于路由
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

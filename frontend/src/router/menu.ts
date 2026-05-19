import {
  DashboardOutlined, UserOutlined, CheckSquareOutlined, FileTextOutlined,
  RobotOutlined, TeamOutlined, BookOutlined, SettingOutlined,
  ApartmentOutlined, ApiOutlined, DatabaseOutlined, AuditOutlined, SafetyOutlined,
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

// v3 · Entity-centric · 8 个一级菜单
export const menuConfig: MenuConfig[] = [
  { key: 'dashboard', label: '工作台',   path: '/dashboard',  icon: ic(DashboardOutlined) },
  { key: 'patients',  label: '患者',     path: '/patients',   icon: ic(UserOutlined) },
  { key: 'tasks',     label: '任务',     path: '/tasks',      icon: ic(CheckSquareOutlined) },
  { key: 'reports',   label: '报告',     path: '/reports',    icon: ic(FileTextOutlined) },

  {
    key: 'agents-group',
    label: '智能体',
    icon: ic(RobotOutlined),
    children: [
      { key: 'agents',       label: '智能体清单', path: '/agents',       icon: ic(RobotOutlined) },
      { key: 'agent-groups', label: '智能体组',   path: '/agent-groups', icon: ic(ApartmentOutlined) },
      { key: 'skills',       label: 'Skill 库',   path: '/skills',       icon: ic(ApiOutlined) },
    ],
  },

  { key: 'cohorts',  label: '群组',     path: '/cohorts',    icon: ic(TeamOutlined) },

  {
    key: 'kb',
    label: '知识库',
    icon: ic(BookOutlined),
    children: [
      { key: 'knowledge', label: '知识库',     path: '/knowledge', icon: ic(BookOutlined) },
      { key: 'prompts',   label: 'Prompt 模板', path: '/prompts',   icon: ic(FileTextOutlined) },
    ],
  },

  {
    key: 'admin',
    label: '管理后台',
    icon: ic(SettingOutlined),
    children: [
      {
        key: 'data-access', label: '数据接入', icon: ic(DatabaseOutlined),
        children: [
          { key: 'connectors',   label: 'Connector', path: '/admin/connectors' },
          { key: 'mappings',     label: 'Mapping',   path: '/admin/mappings' },
          { key: 'dictionaries', label: '字典对齐',  path: '/admin/dictionaries' },
          { key: 'data-quality', label: '数据质量',  path: '/admin/data-quality' },
          { key: 'data-import',  label: '历史回灌',  path: '/admin/data-import' },
        ],
      },
      {
        key: 'org', label: '组织', icon: ic(TeamOutlined),
        children: [
          { key: 'users', label: '用户',     path: '/admin/users' },
          { key: 'roles', label: '角色权限', path: '/admin/roles' },
          { key: 'depts', label: '科室',     path: '/admin/depts' },
        ],
      },
      {
        key: 'audit', label: '审计', icon: ic(AuditOutlined),
        children: [
          { key: 'audit-logs',       label: '审计日志',      path: '/admin/audit-logs' },
          { key: 'agent-executions', label: 'Agent 执行历史', path: '/admin/agent-executions' },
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

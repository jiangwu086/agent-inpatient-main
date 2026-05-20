import {
  DashboardOutlined, UserOutlined, FileTextOutlined,
  RobotOutlined, TeamOutlined, BookOutlined, SettingOutlined,
  ApartmentOutlined, ApiOutlined, DatabaseOutlined, AuditOutlined, SafetyOutlined,
  ProfileOutlined, LineChartOutlined, DollarCircleOutlined,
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
  /** 鼠标悬停的一句话使命说明 */
  tooltip?: string;
}

const ic = (c: any) => createElement(c);

// v4 · 7 个一级菜单 · 工作台合并任务，Prompt 移到智能体下
export const menuConfig: MenuConfig[] = [
  {
    key: 'dashboard', label: '工作台', path: '/dashboard', icon: ic(DashboardOutlined),
    tooltip: '今日工作中心 · 所有待办在这里处理',
  },
  {
    key: 'cockpit', label: '驾驶舱', icon: ic(LineChartOutlined),
    tooltip: '领导视角的医院/药学/运营大屏',
    children: [
      { key: 'cockpit-director',   label: '药剂科主任', path: '/cockpit/director' },
      { key: 'cockpit-hospital',   label: '院领导',     path: '/cockpit/hospital' },
      { key: 'cockpit-operations', label: '运营',       path: '/cockpit/operations' },
    ],
  },
  {
    key: 'patients', label: '患者', path: '/patients', icon: ic(UserOutlined),
    tooltip: '你负责的患者档案库 · 查档案 + 对特定患者跑智能体',
  },
  {
    key: 'cohorts', label: '群组', path: '/cohorts', icon: ic(TeamOutlined),
    tooltip: '患者集合 · 批量跑智能体的入口',
  },
  {
    key: 'reports', label: '报告', path: '/reports', icon: ic(FileTextOutlined),
    tooltip: '智能体已生成的结构化报告 · 归档查阅',
  },

  {
    key: 'agents-group', label: '智能体', icon: ic(RobotOutlined),
    tooltip: '37 个 AI 能力的配置层 · 配 prompt / 灰度 / 监控',
    children: [
      { key: 'agents',       label: '智能体清单', path: '/agents',       icon: ic(RobotOutlined) },
      { key: 'agent-groups', label: '智能体组',   path: '/agent-groups', icon: ic(ApartmentOutlined) },
      { key: 'prompts',      label: 'Prompt 模板', path: '/prompts',     icon: ic(ProfileOutlined) },
      { key: 'skills',       label: 'Skill 库',   path: '/skills',       icon: ic(ApiOutlined) },
    ],
  },

  {
    key: 'knowledge', label: '知识库', path: '/knowledge', icon: ic(BookOutlined),
    tooltip: 'RAG 文档库 · 智能体引用证据的来源',
  },

  {
    key: 'admin', label: '管理后台', icon: ic(SettingOutlined),
    tooltip: 'IT 运维 · 实施工程师工作区',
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
        key: 'his-integration', label: '院内集成', icon: ic(DollarCircleOutlined),
        children: [
          { key: 'billing-charges',    label: '服务费收入',     path: '/admin/billing-charges' },
          { key: 'billing-report',     label: '月度报表',       path: '/admin/billing-monthly-report' },
          { key: 'his-push',           label: 'HIS 对接监控',   path: '/admin/his-integration' },
          { key: 'his-connector-cfg',  label: 'HIS 连接器配置', path: '/admin/his-connector-config' },
          { key: 'adr-submissions',    label: 'ADR 上报日志',   path: '/admin/adr-submissions' },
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

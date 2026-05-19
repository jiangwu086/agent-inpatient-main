import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import { AppLayout } from '@/layout/AppLayout';
import { PlaceholderPage } from '@/components/Placeholder';

import Login from '@/pages/Login';
import Dashboard from '@/pages/Dashboard';
import PatientList from '@/pages/PatientList';
import PatientDetail from '@/pages/PatientDetail';
import PrescriptionList from '@/pages/PrescriptionList';
import PrescriptionDetail from '@/pages/PrescriptionDetail';
import MonitoringList from '@/pages/MonitoringList';
import CohortList from '@/pages/CohortList';
import CohortEditor from '@/pages/CohortEditor';
import AgentList from '@/pages/AgentList';

import ReportList from '@/pages/ReportList';
import ReportDetail from '@/pages/ReportDetail';
import ConnectorList from '@/pages/admin/ConnectorList';
import MappingList from '@/pages/admin/MappingList';
import MappingEditor from '@/pages/admin/MappingEditor';
import DictionaryList from '@/pages/admin/DictionaryList';
import DataQuality from '@/pages/admin/DataQuality';
import AuditLog from '@/pages/admin/AuditLog';

const router = createBrowserRouter([
  { path: '/login', element: <Login /> },
  {
    element: <AppLayout />,
    children: [
      { path: '/', element: <Navigate to="/dashboard" replace /> },
      { path: '/dashboard', element: <Dashboard /> },
      { path: '/patients', element: <PatientList /> },
      { path: '/patients/:id', element: <PatientDetail /> },
      { path: '/prescription-review', element: <PrescriptionList /> },
      { path: '/prescription-review/:id', element: <PrescriptionDetail /> },
      { path: '/monitoring', element: <MonitoringList /> },
      { path: '/adverse-events', element: <PlaceholderPage title="不良反应监测" description="V2 阶段开发：ADR 上报列表 + AI 自动检测可疑反应" /> },
      { path: '/discharge-education', element: <PlaceholderPage title="出院教育" description="V2 阶段开发：AI 一键生成个性化出院教育材料" /> },
      { path: '/reports', element: <ReportList /> },
      { path: '/reports/:id', element: <ReportDetail /> },

      { path: '/agents', element: <AgentList /> },
      { path: '/agents/:id', element: <PlaceholderPage title="智能体编辑器" description="V2 阶段：6 个 Tab 配置 (基础/Prompt/数据范围/工具/输出/灰度)" /> },
      { path: '/agents/:id/executions', element: <PlaceholderPage title="智能体执行历史" description="V2 阶段：单智能体的运行记录 + 输入输出审计" /> },
      { path: '/agents/new', element: <PlaceholderPage title="新建智能体" /> },
      { path: '/agent-groups', element: <PlaceholderPage title="智能体组 (DAG)" description="V2 阶段：ReactFlow 可视化 DAG 编辑器" /> },
      { path: '/cohorts', element: <CohortList /> },
      { path: '/cohorts/new', element: <CohortEditor /> },
      { path: '/cohorts/:id', element: <CohortEditor /> },
      { path: '/knowledge', element: <PlaceholderPage title="知识库" description="V3 阶段：文档上传 + 切片 + 向量化 + 语义检索" /> },
      { path: '/prompts', element: <PlaceholderPage title="Prompt 模板" description="V3 阶段：Prompt 版本化 + 灰度发布" /> },
      { path: '/skills', element: <PlaceholderPage title="Skill 库" description="外部 Skill 系统的代理视图（只读）" /> },

      // Admin
      { path: '/admin/connectors', element: <ConnectorList /> },
      { path: '/admin/mappings', element: <MappingList /> },
      { path: '/admin/mappings/:id', element: <MappingEditor /> },
      { path: '/admin/dictionaries', element: <DictionaryList /> },
      { path: '/admin/data-quality', element: <DataQuality /> },
      { path: '/admin/data-import', element: <PlaceholderPage title="历史数据回灌" description="V2 阶段：存量病历批量导入 + 进度可视化" /> },
      { path: '/admin/users', element: <PlaceholderPage title="用户管理" description="V3 阶段：增删改查 + 绑定科室 + 角色分配" /> },
      { path: '/admin/roles', element: <PlaceholderPage title="角色权限" description="V3 阶段：RBAC 权限矩阵配置" /> },
      { path: '/admin/depts', element: <PlaceholderPage title="科室管理" description="V3 阶段：院内科室树管理" /> },
      { path: '/admin/audit-logs', element: <AuditLog /> },
      { path: '/admin/agent-executions', element: <PlaceholderPage title="Agent 执行历史" description="V2 阶段：所有 Agent 跑过的记录" /> },
      { path: '/admin/settings', element: <PlaceholderPage title="系统设置" description="V3 阶段：LLM 模型 / 外部 Skill 系统 / 通知通道" /> },
      { path: '/admin/monitoring', element: <PlaceholderPage title="监控" description="外链 Grafana 仪表盘" /> },

      { path: '*', element: <PlaceholderPage title="页面未找到" description="404 - 此路径未配置" /> },
    ],
  },
]);

export function AppRouter() {
  return <RouterProvider router={router} />;
}

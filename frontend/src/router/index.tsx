import { createBrowserRouter, Navigate, RouterProvider, useRouteError } from 'react-router-dom';
import { Result, Button } from 'antd';
import { AppLayout } from '@/layout/AppLayout';
import { PlaceholderPage } from '@/components/Placeholder';
import { RequireAuth } from '@/router/guards';

/**
 * 路由级错误隔离：单页 render 崩溃只显示这块，不蔓延到整个 App。
 * 比起 React 全局 ErrorBoundary，这里能让用户继续切换菜单到别的页面。
 */
function RouteError() {
  const err = useRouteError() as Error | undefined;
  return (
    <div style={{ minHeight: '70vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <Result
        status="warning"
        title="此页面渲染失败"
        subTitle={err?.message || '后端可能返回了页面不识别的数据结构。可点击左侧菜单切换到其他页面继续操作。'}
        extra={[
          <Button key="reload" type="primary" onClick={() => window.location.reload()}>刷新本页</Button>,
          <Button key="home" onClick={() => { window.location.href = '/'; }}>返回首页</Button>,
        ]}
      />
    </div>
  );
}

import Login from '@/pages/Login';
import Dashboard from '@/pages/Dashboard';
import DirectorCockpit from '@/pages/DirectorDashboard';
import HospitalCockpit from '@/pages/cockpit/HospitalCockpit';
import OperationsCockpit from '@/pages/cockpit/OperationsCockpit';
import PatientList from '@/pages/PatientList';
import PatientDetail from '@/pages/PatientDetail';
import PharmRecommendations from '@/pages/PharmRecommendations';
import PharmServiceFee from '@/pages/PharmServiceFee';
import PrescriptionList from '@/pages/PrescriptionList';
import PrescriptionDetail from '@/pages/PrescriptionDetail';
import MonitoringList from '@/pages/MonitoringList';
import AdverseEvents from '@/pages/AdverseEvents';
import DischargeEducation from '@/pages/DischargeEducation';
import CohortList from '@/pages/CohortList';
import CohortEditor from '@/pages/CohortEditor';
import CohortDetail from '@/pages/CohortDetail';
import CohortRunReport from '@/pages/CohortRunReport';
import AgentList from '@/pages/AgentList';
import AgentEditor from '@/pages/AgentEditor';
import AgentDetail from '@/pages/AgentDetail';
import AgentGroups from '@/pages/AgentGroups';
import AgentGroupDetail from '@/pages/AgentGroupDetail';
import InpatientReviewList from '@/pages/InpatientReviewList';
import InpatientReviewDetail from '@/pages/InpatientReviewDetail';
import AgentGroupEditor from '@/pages/AgentGroupEditor';
import AgentExecutionHistory from '@/pages/AgentExecutionHistory';
import Knowledge from '@/pages/Knowledge';
import KnowledgeDetail from '@/pages/KnowledgeDetail';
import KnowledgeEditor from '@/pages/KnowledgeEditor';
import PromptTemplates from '@/pages/PromptTemplates';
import PromptTemplateDetail from '@/pages/PromptTemplateDetail';
import PromptEditor from '@/pages/PromptEditor';
import Skills from '@/pages/Skills';
import SkillDetail from '@/pages/SkillDetail';
import SkillEditor from '@/pages/SkillEditor';
import ReportList from '@/pages/ReportList';
import ReportDetail from '@/pages/ReportDetail';
import RunNew from '@/pages/RunNew';
import Messages from '@/pages/Messages';
import ProfileRedirect from '@/pages/ProfileRedirect';
import Preferences from '@/pages/Preferences';

import ConnectorList from '@/pages/admin/ConnectorList';
import ConnectorDetail from '@/pages/admin/ConnectorDetail';
import ConnectorEditor from '@/pages/admin/ConnectorEditor';
import MappingList from '@/pages/admin/MappingList';
import MappingDetail from '@/pages/admin/MappingDetail';
import MappingEditor from '@/pages/admin/MappingEditor';
import DictionaryList from '@/pages/admin/DictionaryList';
import DataQuality from '@/pages/admin/DataQuality';
import DataImport from '@/pages/admin/DataImport';
import ConnectorOperations from '@/pages/admin/ConnectorOperations';
import AuditLog from '@/pages/admin/AuditLog';
import AgentExecutions from '@/pages/admin/AgentExecutions';
import AgentExecutionDetail from '@/pages/admin/AgentExecutionDetail';
import Users from '@/pages/admin/Users';
import UserDetail from '@/pages/admin/UserDetail';
import UserEditor from '@/pages/admin/UserEditor';
import Roles from '@/pages/admin/Roles';
import RoleDetail from '@/pages/admin/RoleDetail';
import RoleEditor from '@/pages/admin/RoleEditor';
import Departments from '@/pages/admin/Departments';
import Settings from '@/pages/admin/Settings';
import Monitoring from '@/pages/admin/Monitoring';
import BillingChargeList from '@/pages/admin/BillingChargeList';
import BillingChargeDetail from '@/pages/admin/BillingChargeDetail';
import HisIntegrationMonitor from '@/pages/admin/HisIntegrationMonitor';
import HisPushDetail from '@/pages/admin/HisPushDetail';
import AdrSubmissionLog from '@/pages/admin/AdrSubmissionLog';
import AdrSubmissionDetail from '@/pages/admin/AdrSubmissionDetail';

const router = createBrowserRouter([
  { path: '/login', element: <Login /> },
  {
    element: <RequireAuth />,
    children: [{
    element: <AppLayout />,
    errorElement: <RouteError />,
    children: [
      { path: '/', element: <Navigate to="/dashboard" replace /> },

      // 4 大核心 Entity
      { path: '/dashboard',     element: <Dashboard /> },

      // 领导驾驶舱
      { path: '/cockpit/director',   element: <DirectorCockpit /> },
      { path: '/cockpit/hospital',   element: <HospitalCockpit /> },
      { path: '/cockpit/operations', element: <OperationsCockpit /> },

      // 全局
      { path: '/messages',      element: <Messages /> },
      { path: '/profile',       element: <ProfileRedirect /> },
      { path: '/preferences',   element: <Preferences /> },

      { path: '/patients',      element: <PatientList /> },
      { path: '/patients/:id',  element: <PatientDetail /> },

      // 药师工作台 + 服务费证据链
      { path: '/pharm/recommendations', element: <PharmRecommendations /> },
      { path: '/pharm/service-fee',     element: <PharmServiceFee /> },

      { path: '/runs/new',      element: <RunNew /> },

      { path: '/reports',       element: <ReportList /> },
      { path: '/reports/:id',   element: <ReportDetail /> },

      // 智能体平台
      { path: '/agents',                element: <AgentList /> },
      { path: '/agents/new',            element: <AgentEditor /> },
      { path: '/agents/:id',            element: <AgentDetail /> },
      { path: '/agents/:id/edit',       element: <AgentEditor /> },
      { path: '/agents/:id/executions', element: <AgentExecutionHistory /> },
      { path: '/agent-groups',          element: <AgentGroups /> },
      { path: '/agent-groups/new',      element: <AgentGroupEditor /> },
      { path: '/agent-groups/:id',      element: <AgentGroupDetail /> },
      { path: '/agent-groups/:id/edit', element: <AgentGroupEditor /> },
      { path: '/skills',                element: <Skills /> },
      { path: '/skills/new',            element: <SkillEditor /> },
      { path: '/skills/:id',            element: <SkillDetail /> },
      { path: '/skills/:id/edit',       element: <SkillEditor /> },

      { path: '/cohorts',               element: <CohortList /> },
      { path: '/cohorts/new',           element: <CohortEditor /> },
      { path: '/cohorts/:id',           element: <CohortDetail /> },
      { path: '/cohorts/:id/edit',      element: <CohortEditor /> },
      { path: '/cohorts/:cohortId/runs/:runId', element: <CohortRunReport /> },

      { path: '/knowledge',          element: <Knowledge /> },
      { path: '/knowledge/new',      element: <KnowledgeEditor /> },
      { path: '/knowledge/:id',      element: <KnowledgeDetail /> },
      { path: '/knowledge/:id/edit', element: <KnowledgeEditor /> },
      { path: '/prompts',           element: <PromptTemplates /> },
      { path: '/prompts/new',       element: <PromptEditor /> },
      { path: '/prompts/:id',       element: <PromptTemplateDetail /> },
      { path: '/prompts/:id/edit',  element: <PromptEditor /> },

      // 兼容旧 URL（功能仍可用，但不在菜单上）- 这些是任务类型的 deeplink
      { path: '/prescription-review',     element: <PrescriptionList /> },
      { path: '/prescription-review/:id', element: <PrescriptionDetail /> },
      { path: '/inpatient-reviews',       element: <InpatientReviewList /> },
      { path: '/inpatient-reviews/:id',   element: <InpatientReviewDetail /> },
      { path: '/monitoring',              element: <MonitoringList /> },
      { path: '/adverse-events',          element: <AdverseEvents /> },
      { path: '/discharge-education',     element: <DischargeEducation /> },

      // 管理后台
      { path: '/admin/connectors',          element: <ConnectorList /> },
      { path: '/admin/connectors/new',      element: <ConnectorEditor /> },
      { path: '/admin/connectors/:id',      element: <ConnectorDetail /> },
      { path: '/admin/connectors/:id/edit', element: <ConnectorEditor /> },
      { path: '/admin/mappings',            element: <MappingList /> },
      { path: '/admin/mappings/new',        element: <MappingEditor /> },
      { path: '/admin/mappings/:id',        element: <MappingDetail /> },
      { path: '/admin/mappings/:id/edit',   element: <MappingEditor /> },
      { path: '/admin/dictionaries',        element: <DictionaryList /> },
      { path: '/admin/operations',          element: <ConnectorOperations /> },
      { path: '/admin/data-quality',     element: <DataQuality /> },
      { path: '/admin/data-import',      element: <DataImport /> },
      { path: '/admin/users',            element: <Users /> },
      { path: '/admin/users/new',        element: <UserEditor /> },
      { path: '/admin/users/:id',        element: <UserDetail /> },
      { path: '/admin/users/:id/edit',   element: <UserEditor /> },
      { path: '/admin/roles',            element: <Roles /> },
      { path: '/admin/roles/new',        element: <RoleEditor /> },
      { path: '/admin/roles/:id',        element: <RoleDetail /> },
      { path: '/admin/roles/:id/edit',   element: <RoleEditor /> },
      { path: '/admin/depts',            element: <Departments /> },
      { path: '/admin/audit-logs',       element: <AuditLog /> },
      { path: '/admin/agent-executions',     element: <AgentExecutions /> },
      { path: '/admin/agent-executions/:id', element: <AgentExecutionDetail /> },
      { path: '/admin/settings',         element: <Settings /> },
      { path: '/admin/monitoring',       element: <Monitoring /> },

      // 院内集成
      { path: '/admin/billing-charges',         element: <BillingChargeList /> },
      { path: '/admin/billing-charges/:id',     element: <BillingChargeDetail /> },
      { path: '/admin/his-integration',         element: <HisIntegrationMonitor /> },
      { path: '/admin/his-integration/:id',     element: <HisPushDetail /> },
      { path: '/admin/adr-submissions',         element: <AdrSubmissionLog /> },
      { path: '/admin/adr-submissions/:id',     element: <AdrSubmissionDetail /> },

      { path: '*', element: <PlaceholderPage title="页面未找到" description="404 - 此路径未配置" /> },
    ],
  }],
  },
]);

export function AppRouter() {
  return <RouterProvider router={router} />;
}

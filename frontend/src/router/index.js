import { jsx as _jsx } from "react/jsx-runtime";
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
import AdverseEvents from '@/pages/AdverseEvents';
import DischargeEducation from '@/pages/DischargeEducation';
import CohortList from '@/pages/CohortList';
import CohortEditor from '@/pages/CohortEditor';
import CohortDetail from '@/pages/CohortDetail';
import AgentList from '@/pages/AgentList';
import AgentEditor from '@/pages/AgentEditor';
import AgentGroups from '@/pages/AgentGroups';
import AgentExecutionHistory from '@/pages/AgentExecutionHistory';
import Knowledge from '@/pages/Knowledge';
import PromptTemplates from '@/pages/PromptTemplates';
import Skills from '@/pages/Skills';
import ReportList from '@/pages/ReportList';
import ReportDetail from '@/pages/ReportDetail';
import RunNew from '@/pages/RunNew';
import ConnectorList from '@/pages/admin/ConnectorList';
import MappingList from '@/pages/admin/MappingList';
import MappingEditor from '@/pages/admin/MappingEditor';
import DictionaryList from '@/pages/admin/DictionaryList';
import DataQuality from '@/pages/admin/DataQuality';
import DataImport from '@/pages/admin/DataImport';
import AuditLog from '@/pages/admin/AuditLog';
import AgentExecutions from '@/pages/admin/AgentExecutions';
import Users from '@/pages/admin/Users';
import Roles from '@/pages/admin/Roles';
import Departments from '@/pages/admin/Departments';
import Settings from '@/pages/admin/Settings';
import Monitoring from '@/pages/admin/Monitoring';
const router = createBrowserRouter([
    { path: '/login', element: _jsx(Login, {}) },
    {
        element: _jsx(AppLayout, {}),
        children: [
            { path: '/', element: _jsx(Navigate, { to: "/dashboard", replace: true }) },
            // 4 大核心 Entity
            { path: '/dashboard', element: _jsx(Dashboard, {}) },
            { path: '/patients', element: _jsx(PatientList, {}) },
            { path: '/patients/:id', element: _jsx(PatientDetail, {}) },
            { path: '/runs/new', element: _jsx(RunNew, {}) },
            { path: '/reports', element: _jsx(ReportList, {}) },
            { path: '/reports/:id', element: _jsx(ReportDetail, {}) },
            // 智能体平台
            { path: '/agents', element: _jsx(AgentList, {}) },
            { path: '/agents/new', element: _jsx(AgentEditor, {}) },
            { path: '/agents/:id', element: _jsx(AgentEditor, {}) },
            { path: '/agents/:id/executions', element: _jsx(AgentExecutionHistory, {}) },
            { path: '/agent-groups', element: _jsx(AgentGroups, {}) },
            { path: '/skills', element: _jsx(Skills, {}) },
            { path: '/cohorts', element: _jsx(CohortList, {}) },
            { path: '/cohorts/new', element: _jsx(CohortEditor, {}) },
            { path: '/cohorts/:id', element: _jsx(CohortDetail, {}) },
            { path: '/cohorts/:id/edit', element: _jsx(CohortEditor, {}) },
            { path: '/knowledge', element: _jsx(Knowledge, {}) },
            { path: '/prompts', element: _jsx(PromptTemplates, {}) },
            // 兼容旧 URL（功能仍可用，但不在菜单上）- 这些是任务类型的 deeplink
            { path: '/prescription-review', element: _jsx(PrescriptionList, {}) },
            { path: '/prescription-review/:id', element: _jsx(PrescriptionDetail, {}) },
            { path: '/monitoring', element: _jsx(MonitoringList, {}) },
            { path: '/adverse-events', element: _jsx(AdverseEvents, {}) },
            { path: '/discharge-education', element: _jsx(DischargeEducation, {}) },
            // 管理后台
            { path: '/admin/connectors', element: _jsx(ConnectorList, {}) },
            { path: '/admin/mappings', element: _jsx(MappingList, {}) },
            { path: '/admin/mappings/:id', element: _jsx(MappingEditor, {}) },
            { path: '/admin/dictionaries', element: _jsx(DictionaryList, {}) },
            { path: '/admin/data-quality', element: _jsx(DataQuality, {}) },
            { path: '/admin/data-import', element: _jsx(DataImport, {}) },
            { path: '/admin/users', element: _jsx(Users, {}) },
            { path: '/admin/roles', element: _jsx(Roles, {}) },
            { path: '/admin/depts', element: _jsx(Departments, {}) },
            { path: '/admin/audit-logs', element: _jsx(AuditLog, {}) },
            { path: '/admin/agent-executions', element: _jsx(AgentExecutions, {}) },
            { path: '/admin/settings', element: _jsx(Settings, {}) },
            { path: '/admin/monitoring', element: _jsx(Monitoring, {}) },
            { path: '*', element: _jsx(PlaceholderPage, { title: "\u9875\u9762\u672A\u627E\u5230", description: "404 - \u6B64\u8DEF\u5F84\u672A\u914D\u7F6E" }) },
        ],
    },
]);
export function AppRouter() {
    return _jsx(RouterProvider, { router: router });
}

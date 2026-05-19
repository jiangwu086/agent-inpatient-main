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
import CohortList from '@/pages/CohortList';
import CohortEditor from '@/pages/CohortEditor';
import AgentList from '@/pages/AgentList';
import ConnectorList from '@/pages/admin/ConnectorList';
import MappingList from '@/pages/admin/MappingList';
import MappingEditor from '@/pages/admin/MappingEditor';
import DictionaryList from '@/pages/admin/DictionaryList';
import DataQuality from '@/pages/admin/DataQuality';
import AuditLog from '@/pages/admin/AuditLog';
const router = createBrowserRouter([
    { path: '/login', element: _jsx(Login, {}) },
    {
        element: _jsx(AppLayout, {}),
        children: [
            { path: '/', element: _jsx(Navigate, { to: "/dashboard", replace: true }) },
            { path: '/dashboard', element: _jsx(Dashboard, {}) },
            { path: '/patients', element: _jsx(PatientList, {}) },
            { path: '/patients/:id', element: _jsx(PatientDetail, {}) },
            { path: '/prescription-review', element: _jsx(PrescriptionList, {}) },
            { path: '/prescription-review/:id', element: _jsx(PrescriptionDetail, {}) },
            { path: '/monitoring', element: _jsx(MonitoringList, {}) },
            { path: '/adverse-events', element: _jsx(PlaceholderPage, { title: "\u4E0D\u826F\u53CD\u5E94\u76D1\u6D4B", description: "V2 \u9636\u6BB5\u5F00\u53D1\uFF1AADR \u4E0A\u62A5\u5217\u8868 + AI \u81EA\u52A8\u68C0\u6D4B\u53EF\u7591\u53CD\u5E94" }) },
            { path: '/discharge-education', element: _jsx(PlaceholderPage, { title: "\u51FA\u9662\u6559\u80B2", description: "V2 \u9636\u6BB5\u5F00\u53D1\uFF1AAI \u4E00\u952E\u751F\u6210\u4E2A\u6027\u5316\u51FA\u9662\u6559\u80B2\u6750\u6599" }) },
            { path: '/reports', element: _jsx(PlaceholderPage, { title: "\u6211\u7684\u62A5\u544A", description: "V3 \u9636\u6BB5\u5F00\u53D1\uFF1A\u4E2A\u4EBA\u5DE5\u4F5C\u91CF\u7EDF\u8BA1\u3001\u6708\u5EA6\u62A5\u544A" }) },
            { path: '/agents', element: _jsx(AgentList, {}) },
            { path: '/agents/:id', element: _jsx(PlaceholderPage, { title: "\u667A\u80FD\u4F53\u7F16\u8F91\u5668", description: "V2 \u9636\u6BB5\uFF1A6 \u4E2A Tab \u914D\u7F6E (\u57FA\u7840/Prompt/\u6570\u636E\u8303\u56F4/\u5DE5\u5177/\u8F93\u51FA/\u7070\u5EA6)" }) },
            { path: '/agents/new', element: _jsx(PlaceholderPage, { title: "\u65B0\u5EFA\u667A\u80FD\u4F53" }) },
            { path: '/agent-groups', element: _jsx(PlaceholderPage, { title: "\u667A\u80FD\u4F53\u7EC4 (DAG)", description: "V2 \u9636\u6BB5\uFF1AReactFlow \u53EF\u89C6\u5316 DAG \u7F16\u8F91\u5668" }) },
            { path: '/cohorts', element: _jsx(CohortList, {}) },
            { path: '/cohorts/new', element: _jsx(CohortEditor, {}) },
            { path: '/cohorts/:id', element: _jsx(CohortEditor, {}) },
            { path: '/knowledge', element: _jsx(PlaceholderPage, { title: "\u77E5\u8BC6\u5E93", description: "V3 \u9636\u6BB5\uFF1A\u6587\u6863\u4E0A\u4F20 + \u5207\u7247 + \u5411\u91CF\u5316 + \u8BED\u4E49\u68C0\u7D22" }) },
            { path: '/prompts', element: _jsx(PlaceholderPage, { title: "Prompt \u6A21\u677F", description: "V3 \u9636\u6BB5\uFF1APrompt \u7248\u672C\u5316 + \u7070\u5EA6\u53D1\u5E03" }) },
            { path: '/skills', element: _jsx(PlaceholderPage, { title: "Skill \u5E93", description: "\u5916\u90E8 Skill \u7CFB\u7EDF\u7684\u4EE3\u7406\u89C6\u56FE\uFF08\u53EA\u8BFB\uFF09" }) },
            // Admin
            { path: '/admin/connectors', element: _jsx(ConnectorList, {}) },
            { path: '/admin/mappings', element: _jsx(MappingList, {}) },
            { path: '/admin/mappings/:id', element: _jsx(MappingEditor, {}) },
            { path: '/admin/dictionaries', element: _jsx(DictionaryList, {}) },
            { path: '/admin/data-quality', element: _jsx(DataQuality, {}) },
            { path: '/admin/data-import', element: _jsx(PlaceholderPage, { title: "\u5386\u53F2\u6570\u636E\u56DE\u704C", description: "V2 \u9636\u6BB5\uFF1A\u5B58\u91CF\u75C5\u5386\u6279\u91CF\u5BFC\u5165 + \u8FDB\u5EA6\u53EF\u89C6\u5316" }) },
            { path: '/admin/users', element: _jsx(PlaceholderPage, { title: "\u7528\u6237\u7BA1\u7406", description: "V3 \u9636\u6BB5\uFF1A\u589E\u5220\u6539\u67E5 + \u7ED1\u5B9A\u79D1\u5BA4 + \u89D2\u8272\u5206\u914D" }) },
            { path: '/admin/roles', element: _jsx(PlaceholderPage, { title: "\u89D2\u8272\u6743\u9650", description: "V3 \u9636\u6BB5\uFF1ARBAC \u6743\u9650\u77E9\u9635\u914D\u7F6E" }) },
            { path: '/admin/depts', element: _jsx(PlaceholderPage, { title: "\u79D1\u5BA4\u7BA1\u7406", description: "V3 \u9636\u6BB5\uFF1A\u9662\u5185\u79D1\u5BA4\u6811\u7BA1\u7406" }) },
            { path: '/admin/audit-logs', element: _jsx(AuditLog, {}) },
            { path: '/admin/agent-executions', element: _jsx(PlaceholderPage, { title: "Agent \u6267\u884C\u5386\u53F2", description: "V2 \u9636\u6BB5\uFF1A\u6240\u6709 Agent \u8DD1\u8FC7\u7684\u8BB0\u5F55" }) },
            { path: '/admin/settings', element: _jsx(PlaceholderPage, { title: "\u7CFB\u7EDF\u8BBE\u7F6E", description: "V3 \u9636\u6BB5\uFF1ALLM \u6A21\u578B / \u5916\u90E8 Skill \u7CFB\u7EDF / \u901A\u77E5\u901A\u9053" }) },
            { path: '/admin/monitoring', element: _jsx(PlaceholderPage, { title: "\u76D1\u63A7", description: "\u5916\u94FE Grafana \u4EEA\u8868\u76D8" }) },
            { path: '*', element: _jsx(PlaceholderPage, { title: "\u9875\u9762\u672A\u627E\u5230", description: "404 - \u6B64\u8DEF\u5F84\u672A\u914D\u7F6E" }) },
        ],
    },
]);
export function AppRouter() {
    return _jsx(RouterProvider, { router: router });
}

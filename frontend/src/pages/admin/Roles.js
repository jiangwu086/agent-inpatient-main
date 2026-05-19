import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Table, Button } from 'antd';
import { PlusOutlined, CheckOutlined, MinusOutlined } from '@ant-design/icons';
import { Surface, PageTitle, StatusPill } from '@/components/ui';
const roles = [
    { code: 'super_admin', name: '超级管理员', isSystem: true, users: 0 },
    { code: 'admin', name: '管理员', isSystem: true, users: 1 },
    { code: 'implementor', name: '实施工程师', isSystem: true, users: 1 },
    { code: 'chief_pharmacist', name: '主任药师', isSystem: true, users: 1 },
    { code: 'pharmacist', name: '药师', isSystem: true, users: 4 },
    { code: 'physician', name: '临床医师', isSystem: true, users: 12 },
];
const permissionMatrix = [
    { code: 'prescription:view', name: '查看审方', admin: 'full', chief: 'full', pharm: 'full', impl: 'view', physician: 'view' },
    { code: 'prescription:review', name: '审方决策', admin: 'full', chief: 'full', pharm: 'full', impl: 'no', physician: 'no' },
    { code: 'monitoring:handle', name: '处理监护任务', admin: 'full', chief: 'full', pharm: 'full', impl: 'no', physician: 'no' },
    { code: 'patient:view', name: '查看患者', admin: 'full', chief: 'full', pharm: 'full', impl: 'view', physician: 'full' },
    { code: 'patient:export', name: '导出患者数据', admin: 'full', chief: 'full', pharm: 'no', impl: 'no', physician: 'no' },
    { code: 'cohort:manage', name: '管理群组', admin: 'full', chief: 'full', pharm: 'limit', impl: 'no', physician: 'no' },
    { code: 'agent:manage', name: '配置智能体', admin: 'full', chief: 'full', pharm: 'no', impl: 'no', physician: 'no' },
    { code: 'connector:manage', name: '管理 Connector', admin: 'full', chief: 'no', pharm: 'no', impl: 'full', physician: 'no' },
    { code: 'mapping:manage', name: '管理 Mapping', admin: 'full', chief: 'no', pharm: 'no', impl: 'full', physician: 'no' },
    { code: 'iam:user_manage', name: '用户管理', admin: 'full', chief: 'no', pharm: 'no', impl: 'no', physician: 'no' },
    { code: 'audit:view_all', name: '查看全院审计', admin: 'full', chief: 'no', pharm: 'no', impl: 'full', physician: 'no' },
    { code: 'system:settings', name: '系统设置', admin: 'no', chief: 'no', pharm: 'no', impl: 'no', physician: 'no' },
];
function Mark({ v }) {
    if (v === 'full')
        return _jsx("span", { style: { color: '#15803d', fontSize: 14 }, children: _jsx(CheckOutlined, {}) });
    if (v === 'limit')
        return _jsx(StatusPill, { tone: "warning", children: "\u53D7\u9650" });
    if (v === 'view')
        return _jsx(StatusPill, { tone: "info", children: "\u53EA\u8BFB" });
    return _jsx("span", { style: { color: '#cbd5e1' }, children: _jsx(MinusOutlined, {}) });
}
export default function Roles() {
    return (_jsxs("div", { children: [_jsx(PageTitle, { eyebrow: "\u7EC4\u7EC7", title: "\u89D2\u8272\u6743\u9650", description: "\u57FA\u4E8E RBAC \u7684\u529F\u80FD\u6743\u9650 + \u79D1\u5BA4\u6570\u636E\u8303\u56F4\u77E9\u9635 \u00B7 24 \u4E2A\u6743\u9650\u70B9 / 6 \u4E2A\u5185\u7F6E\u89D2\u8272", action: _jsx(Button, { type: "primary", icon: _jsx(PlusOutlined, {}), children: "\u65B0\u5EFA\u89D2\u8272" }) }), _jsx("div", { style: { display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 12, marginBottom: 20 }, children: roles.map((r) => (_jsxs(Surface, { padding: 14, children: [_jsx("div", { style: { fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#2563eb', marginBottom: 4 }, children: r.name }), _jsx("div", { style: { fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#94a3b8', marginBottom: 8 }, children: r.code }), _jsxs("div", { style: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }, children: [_jsx("div", { style: { fontFamily: "'JetBrains Mono'", fontSize: 22, fontWeight: 600, color: '#0f172a' }, children: r.users }), _jsx("div", { style: { fontSize: 11, color: '#64748b' }, children: "\u7528\u6237" })] }), r.isSystem && _jsx(StatusPill, { tone: "neutral", children: "\u7CFB\u7EDF\u5185\u7F6E" })] }, r.code))) }), _jsxs(Surface, { padding: 0, children: [_jsxs("div", { style: { padding: '14px 20px', borderBottom: '1px solid #e2e8f0' }, children: [_jsx("div", { style: { fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#2563eb' }, children: "\u6743\u9650\u77E9\u9635" }), _jsx("div", { style: { fontSize: 12, color: '#64748b', marginTop: 2 }, children: "\u52FE\u9009 = \u62E5\u6709\u6B64\u6743\u9650 \u00B7 \u53D7\u9650 / \u53EA\u8BFB = \u90E8\u5206\u6743\u9650" })] }), _jsx(Table, { dataSource: permissionMatrix, rowKey: "code", size: "middle", pagination: false, columns: [
                            { title: '权限', dataIndex: 'name', render: (v) => _jsx("strong", { children: v }) },
                            { title: 'Code', dataIndex: 'code', width: 220, render: (v) => _jsx("code", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#94a3b8' }, children: v }) },
                            { title: '管理员', dataIndex: 'admin', width: 90, align: 'center', render: (v) => _jsx(Mark, { v: v }) },
                            { title: '主任药师', dataIndex: 'chief', width: 90, align: 'center', render: (v) => _jsx(Mark, { v: v }) },
                            { title: '药师', dataIndex: 'pharm', width: 90, align: 'center', render: (v) => _jsx(Mark, { v: v }) },
                            { title: '实施', dataIndex: 'impl', width: 90, align: 'center', render: (v) => _jsx(Mark, { v: v }) },
                            { title: '临床医师', dataIndex: 'physician', width: 90, align: 'center', render: (v) => _jsx(Mark, { v: v }) },
                        ] })] })] }));
}

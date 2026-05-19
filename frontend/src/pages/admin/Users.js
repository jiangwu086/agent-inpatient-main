import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Table, Space, Button, Avatar, Input, Select } from 'antd';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { Surface, PageTitle, StatusPill, Metric } from '@/components/ui';
const users = [
    { id: 1, name: '系统管理员', username: 'admin', phone: '—', dept: '药学部', roles: ['admin'], status: 'active', lastLogin: '2026-05-19T08:00:00Z' },
    { id: 12, name: '张药师', username: '13800138000', phone: '138****8000', dept: '心血管内科', roles: ['pharmacist'], status: 'active', lastLogin: '2026-05-19T09:30:00Z' },
    { id: 13, name: '王主任', username: '13900139001', phone: '139****9001', dept: '药学部', roles: ['chief_pharmacist'], status: 'active', lastLogin: '2026-05-19T07:45:00Z' },
    { id: 14, name: '李药师', username: '13700137002', phone: '137****7002', dept: '肾内科', roles: ['pharmacist'], status: 'active', lastLogin: '2026-05-18T18:20:00Z' },
    { id: 15, name: '陈药师', username: '13600136003', phone: '136****6003', dept: '感染科', roles: ['pharmacist'], status: 'active', lastLogin: '2026-05-18T11:00:00Z' },
    { id: 16, name: '钱药师', username: '13500135004', phone: '135****5004', dept: '肿瘤科', roles: ['pharmacist'], status: 'disabled', lastLogin: '2026-05-10T16:00:00Z' },
    { id: 20, name: '李实施', username: 'li.shishi', phone: '188****8888', dept: '药学部', roles: ['implementor'], status: 'active', lastLogin: '2026-05-19T08:30:00Z' },
];
const roleLabel = {
    admin: '管理员',
    chief_pharmacist: '主任药师',
    pharmacist: '药师',
    physician: '临床医师',
    implementor: '实施工程师',
};
export default function Users() {
    return (_jsxs("div", { children: [_jsx(PageTitle, { eyebrow: "\u7EC4\u7EC7", title: "\u7528\u6237\u7BA1\u7406", description: "\u7528\u6237\u8D26\u53F7 / \u89D2\u8272 / \u79D1\u5BA4\u7ED1\u5B9A / \u5BC6\u7801\u91CD\u7F6E \u00B7 \u7B49\u4FDD\u4E09\u7EA7\u5408\u89C4", action: _jsx(Button, { type: "primary", icon: _jsx(PlusOutlined, {}), children: "\u65B0\u5EFA\u7528\u6237" }) }), _jsxs("div", { style: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }, children: [_jsx(Surface, { children: _jsx(Metric, { label: "\u7528\u6237\u603B\u6570", value: users.length }) }), _jsx(Surface, { children: _jsx(Metric, { label: "\u6D3B\u8DC3", value: users.filter((u) => u.status === 'active').length, accent: "success" }) }), _jsx(Surface, { children: _jsx(Metric, { label: "\u7981\u7528", value: users.filter((u) => u.status === 'disabled').length }) }), _jsx(Surface, { children: _jsx(Metric, { label: "\u4ECA\u65E5\u767B\u5F55", value: 5, accent: "info" }) })] }), _jsxs(Surface, { padding: 0, children: [_jsxs("div", { style: { padding: '14px 20px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between' }, children: [_jsxs(Space, { children: [_jsx(Select, { defaultValue: "all", style: { width: 140 }, options: [
                                            { value: 'all', label: '所有科室' }, { value: 'pharmacy', label: '药学部' }, { value: 'cardio', label: '心血管内科' },
                                        ] }), _jsx(Select, { defaultValue: "all", style: { width: 140 }, options: [
                                            { value: 'all', label: '所有角色' }, ...Object.entries(roleLabel).map(([k, v]) => ({ value: k, label: v })),
                                        ] }), _jsx(Select, { defaultValue: "all", style: { width: 120 }, options: [
                                            { value: 'all', label: '所有状态' }, { value: 'active', label: '活跃' }, { value: 'disabled', label: '禁用' },
                                        ] })] }), _jsx(Input, { prefix: _jsx(SearchOutlined, { style: { color: '#94a3b8' } }), placeholder: "\u59D3\u540D / \u5DE5\u53F7", style: { width: 220 } })] }), _jsx(Table, { dataSource: users, rowKey: "id", size: "middle", pagination: false, columns: [
                            {
                                title: '用户',
                                render: (_, u) => (_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 10 }, children: [_jsx(Avatar, { size: 32, style: { background: 'linear-gradient(135deg, #2563eb, #3b82f6)', fontWeight: 600 }, children: u.name.charAt(0) }), _jsxs("div", { children: [_jsx("div", { style: { fontWeight: 500 }, children: u.name }), _jsx("div", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#94a3b8' }, children: u.username })] })] })),
                            },
                            { title: '手机', dataIndex: 'phone', width: 130, render: (v) => _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 12 }, children: v }) },
                            { title: '科室', dataIndex: 'dept', width: 130 },
                            {
                                title: '角色', dataIndex: 'roles', width: 150,
                                render: (rs) => _jsx(Space, { size: 4, children: rs.map((r) => _jsx(StatusPill, { tone: "accent", children: roleLabel[r] }, r)) }),
                            },
                            { title: '状态', dataIndex: 'status', width: 90, render: (s) => _jsx(StatusPill, { tone: s === 'active' ? 'success' : 'neutral', dot: true, children: s === 'active' ? '活跃' : '禁用' }) },
                            { title: '最近登录', dataIndex: 'lastLogin', width: 140, render: (v) => _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }, children: new Date(v).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) }) },
                            {
                                title: '', width: 160, align: 'right',
                                render: () => _jsxs(Space, { size: 4, children: [_jsx(Button, { size: "small", type: "link", children: "\u7F16\u8F91" }), _jsx(Button, { size: "small", type: "link", children: "\u6539\u89D2\u8272" }), _jsx(Button, { size: "small", type: "link", children: "\u91CD\u7F6E\u5BC6\u7801" })] }),
                            },
                        ] })] })] }));
}

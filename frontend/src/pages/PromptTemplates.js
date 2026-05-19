import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Table, Space, Button, Select } from 'antd';
import { PlusOutlined, EditOutlined, HistoryOutlined } from '@ant-design/icons';
import { useState } from 'react';
import { Surface, StatusPill } from '@/components/ui';
const templates = [
    { id: 1, code: 'antimicrobial_review', name: '抗菌药物审查', category: '审方', currentVersion: 4.1, versions: 8, lastModified: '2026-05-15', owner: '张药师' },
    { id: 2, code: 'pharmacy_round', name: '药学查房', category: '查房', currentVersion: 3.2, versions: 12, lastModified: '2026-05-12', owner: '王主任' },
    { id: 3, code: 'discharge_education', name: '出院教育生成', category: '教育', currentVersion: 2.0, versions: 5, lastModified: '2026-05-10', owner: '李药师' },
    { id: 4, code: 'adr_evaluation', name: 'ADR 关联性评价', category: '安全', currentVersion: 1.7, versions: 4, lastModified: '2026-05-08', owner: '王主任' },
    { id: 5, code: 'tdm_recommendation', name: 'TDM 浓度推荐', category: '监护', currentVersion: 1.2, versions: 3, lastModified: '2026-05-05', owner: '张药师' },
    { id: 6, code: 'mtm_plan', name: 'MTM 用药管理', category: '查房', currentVersion: 1.3, versions: 6, lastModified: '2026-05-02', owner: '张药师' },
];
export default function PromptTemplates() {
    const [cats, setCats] = useState([]);
    const catSet = Array.from(new Set(templates.map((t) => t.category)));
    const catCount = (c) => templates.filter((t) => t.category === c).length;
    const filtered = cats.length > 0 ? templates.filter((t) => cats.includes(t.category)) : templates;
    return (_jsxs("div", { children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 12, flexWrap: 'wrap' }, children: [_jsx(Space, { size: 6, wrap: true, children: _jsx(Select, { mode: "multiple", allowClear: true, placeholder: "\u5206\u7C7B", value: cats, onChange: setCats, style: { minWidth: 200 }, maxTagCount: "responsive", options: catSet.map((c) => ({ value: c, label: `${c} (${catCount(c)})` })) }) }), _jsx(Space, { size: 8, children: _jsx(Button, { type: "primary", icon: _jsx(PlusOutlined, {}), children: "\u65B0\u5EFA\u6A21\u677F" }) })] }), _jsxs("div", { style: { marginBottom: 10, fontSize: 12, color: '#71717a' }, children: ["\u5171 ", _jsx("strong", { style: { color: '#09090b', fontFamily: "'JetBrains Mono'" }, children: templates.length }), " \u6A21\u677F", _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), _jsx("strong", { style: { color: '#09090b', fontFamily: "'JetBrains Mono'" }, children: templates.reduce((s, t) => s + t.versions, 0) }), " \u4E2A\u7248\u672C", _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), "\u672C\u6708\u4FEE\u6539 ", _jsx("strong", { style: { color: '#09090b', fontFamily: "'JetBrains Mono'" }, children: "4" }), _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), _jsx("span", { style: { color: '#2563eb' }, children: "\u7070\u5EA6\u4E2D 1" }), _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), "\u663E\u793A ", _jsx("strong", { style: { color: '#09090b', fontFamily: "'JetBrains Mono'" }, children: filtered.length }), " \u4E2A"] }), _jsx(Surface, { padding: 0, children: _jsx(Table, { dataSource: filtered, rowKey: "id", size: "middle", pagination: false, columns: [
                        { title: '模板', dataIndex: 'name', render: (v) => _jsx("strong", { children: v }) },
                        { title: 'Code', dataIndex: 'code', width: 200, render: (v) => _jsx("code", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#2563eb' }, children: v }) },
                        { title: '分类', dataIndex: 'category', width: 100, render: (v) => _jsx(StatusPill, { tone: "accent", children: v }) },
                        { title: '当前版本', dataIndex: 'currentVersion', width: 100, render: (v) => _jsxs("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 13, fontWeight: 600, color: '#2563eb' }, children: ["v", v] }) },
                        { title: '历史版本', dataIndex: 'versions', width: 100, render: (v) => _jsxs(StatusPill, { tone: "neutral", children: [_jsx("span", { style: { fontFamily: "'JetBrains Mono'" }, children: v }), " \u4E2A"] }) },
                        { title: '负责人', dataIndex: 'owner', width: 90 },
                        { title: '最近修改', dataIndex: 'lastModified', width: 110, render: (v) => _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }, children: v }) },
                        {
                            title: '', width: 160, align: 'right',
                            render: () => (_jsxs(Space, { size: 4, children: [_jsx(Button, { size: "small", type: "link", icon: _jsx(EditOutlined, {}), children: "\u7F16\u8F91" }), _jsx(Button, { size: "small", type: "link", icon: _jsx(HistoryOutlined, {}), children: "\u5386\u53F2" })] })),
                        },
                    ] }) })] }));
}

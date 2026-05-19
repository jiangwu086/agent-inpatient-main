import { jsxs as _jsxs, jsx as _jsx } from "react/jsx-runtime";
import { Space, Button, Select, Input, Table } from 'antd';
import { PlusOutlined, ExportOutlined, SearchOutlined, ArrowRightOutlined } from '@ant-design/icons';
import { useState } from 'react';
import { Surface, StatusPill, ViewToggle } from '@/components/ui';
import { useViewMode } from '@/hooks/useViewMode';
const allReports = [
    { id: 6001, patient: '王某某', bed: '02-15', drug: '万古霉素', reaction: '皮疹+肝酶轻度升高', severity: 'moderate', causality: '很可能', reporter: '张药师', status: 'pending_followup', reportedAt: '2026-05-18T11:20:00Z' },
    { id: 6002, patient: '孙某某', bed: '02-09', drug: '头孢曲松', reaction: '皮疹（青霉素交叉过敏）', severity: 'moderate', causality: '可能', reporter: '王药师', status: 'submitted_national', reportedAt: '2026-05-17T16:30:00Z' },
    { id: 6003, patient: '李某某', bed: '03-08', drug: '华法林', reaction: '齿龈出血', severity: 'mild', causality: '很可能', reporter: '张药师', status: 'submitted_national', reportedAt: '2026-05-15T09:15:00Z' },
    { id: 6004, patient: '吴某某', bed: '03-15', drug: '阿托伐他汀', reaction: 'CK 升高 (5×ULN)', severity: 'severe', causality: '肯定', reporter: '王主任', status: 'pending_followup', reportedAt: '2026-05-14T10:00:00Z' },
];
const severityConf = {
    mild: { tone: 'info', label: '轻度', color: '#2563eb' },
    moderate: { tone: 'warning', label: '中度', color: '#d97706' },
    severe: { tone: 'danger', label: '重度', color: '#dc2626' },
};
const statusConf = {
    pending_followup: { tone: 'warning', label: '待跟踪' },
    submitted_national: { tone: 'success', label: '已上报国家' },
    closed: { tone: 'neutral', label: '已关闭' },
};
function fmt(s) {
    return new Date(s).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}
function AdrCard({ r }) {
    const sc = severityConf[r.severity];
    return (_jsxs(Surface, { hoverable: true, padding: 14, children: [_jsx("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }, children: _jsxs("div", { children: [_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }, children: [_jsxs("code", { style: { fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa' }, children: ["ADR-", r.id] }), _jsx(StatusPill, { tone: sc.tone, dot: true, children: sc.label }), _jsx(StatusPill, { tone: statusConf[r.status].tone, children: statusConf[r.status].label })] }), _jsx("h3", { style: { margin: 0, fontSize: 15, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }, children: r.drug }), _jsxs("div", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a', marginTop: 3 }, children: [r.patient, " \u00B7 \u5E8A ", r.bed] })] }) }), _jsxs("div", { style: {
                    padding: '10px 12px', background: '#fafaf9', borderRadius: 6,
                    borderLeft: `2px solid ${sc.color}`, marginBottom: 12,
                }, children: [_jsx("div", { style: { fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#a1a1aa', marginBottom: 3 }, children: "\u53CD\u5E94\u63CF\u8FF0" }), _jsx("div", { style: { fontSize: 12, color: '#3f3f46', lineHeight: 1.55 }, children: r.reaction })] }), _jsxs("div", { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }, children: [_jsxs("div", { style: { fontSize: 11 }, children: [_jsx("div", { style: { color: '#a1a1aa', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 600, marginBottom: 2 }, children: "\u5173\u8054\u6027" }), _jsx("div", { style: { color: '#09090b', fontWeight: 500 }, children: r.causality })] }), _jsxs("div", { style: { fontSize: 11 }, children: [_jsx("div", { style: { color: '#a1a1aa', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 600, marginBottom: 2 }, children: "\u4E0A\u62A5\u4EBA" }), _jsx("div", { style: { color: '#09090b', fontWeight: 500 }, children: r.reporter })] })] }), _jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTop: '1px solid rgba(9,9,11,0.04)' }, children: [_jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }, children: fmt(r.reportedAt) }), _jsx(Button, { size: "small", icon: _jsx(ArrowRightOutlined, {}), children: "\u8BE6\u60C5" })] })] }));
}
export default function AdverseEvents() {
    const [view, setView] = useViewMode('adverse', 'cards');
    const [severity, setSeverity] = useState([]);
    const [status, setStatus] = useState([]);
    const [search, setSearch] = useState('');
    const reports = allReports.filter((r) => {
        if (severity.length > 0 && !severity.includes(r.severity))
            return false;
        if (status.length > 0 && !status.includes(r.status))
            return false;
        if (search) {
            const s = search.toLowerCase();
            if (!r.patient.toLowerCase().includes(s) && !r.drug.toLowerCase().includes(s))
                return false;
        }
        return true;
    });
    const sevCount = (s) => allReports.filter((r) => r.severity === s).length;
    const stCount = (s) => allReports.filter((r) => r.status === s).length;
    return (_jsxs("div", { children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 12, flexWrap: 'wrap' }, children: [_jsxs(Space, { wrap: true, size: 6, children: [_jsx(Select, { mode: "multiple", allowClear: true, placeholder: "\u4E25\u91CD\u5EA6", value: severity, onChange: setSeverity, style: { minWidth: 160 }, maxTagCount: "responsive", options: [
                                    { value: 'severe', label: `重度 (${sevCount('severe')})` },
                                    { value: 'moderate', label: `中度 (${sevCount('moderate')})` },
                                    { value: 'mild', label: `轻度 (${sevCount('mild')})` },
                                ] }), _jsx(Select, { mode: "multiple", allowClear: true, placeholder: "\u72B6\u6001", value: status, onChange: setStatus, style: { minWidth: 180 }, maxTagCount: "responsive", options: [
                                    { value: 'pending_followup', label: `待跟踪 (${stCount('pending_followup')})` },
                                    { value: 'submitted_national', label: `已上报国家 (${stCount('submitted_national')})` },
                                    { value: 'closed', label: `已关闭 (${stCount('closed')})` },
                                ] })] }), _jsxs(Space, { size: 8, children: [_jsx(Input, { prefix: _jsx(SearchOutlined, { style: { color: '#a1a1aa', fontSize: 12 } }), placeholder: "\u641C\u7D22\u60A3\u8005 / \u836F\u54C1", value: search, onChange: (e) => setSearch(e.target.value), style: { width: 220 }, allowClear: true }), _jsx(ViewToggle, { value: view, onChange: setView }), _jsx(Button, { icon: _jsx(ExportOutlined, {}), children: "\u5BFC\u51FA" }), _jsx(Button, { type: "primary", icon: _jsx(PlusOutlined, {}), children: "\u4E3B\u52A8\u4E0A\u62A5" })] })] }), _jsxs("div", { style: { marginBottom: 10, fontSize: 12, color: '#71717a' }, children: ["\u672C\u6708 ", _jsx("strong", { style: { color: '#09090b', fontFamily: "'JetBrains Mono'" }, children: allReports.length }), " \u4F8B", _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), _jsxs("span", { style: { color: '#dc2626' }, children: [sevCount('severe'), " \u91CD\u5EA6"] }), _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), _jsxs("span", { style: { color: '#d97706' }, children: [sevCount('moderate'), " \u4E2D\u5EA6"] }), _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), _jsxs("span", { style: { color: '#2563eb' }, children: [sevCount('mild'), " \u8F7B\u5EA6"] }), _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), _jsxs("span", { style: { color: '#16a34a' }, children: [stCount('submitted_national'), " \u5DF2\u4E0A\u62A5"] }), _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), _jsxs("span", { style: { color: '#d97706' }, children: [stCount('pending_followup'), " \u5F85\u56DE\u8BBF"] }), _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), "\u663E\u793A ", _jsx("strong", { style: { color: '#09090b', fontFamily: "'JetBrains Mono'" }, children: reports.length }), " \u4F8B"] }), view === 'cards' && (_jsx("div", { style: { display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }, children: reports.map((r) => _jsx(AdrCard, { r: r }, r.id)) })), view === 'list' && (_jsx(Surface, { padding: 0, children: _jsx(Table, { dataSource: reports, rowKey: "id", size: "middle", pagination: { pageSize: 20 }, columns: [
                        { title: '编号', dataIndex: 'id', width: 100, render: (v) => _jsxs("code", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#2563eb' }, children: ["ADR-", v] }) },
                        { title: '患者', width: 140, render: (_, r) => _jsxs("span", { children: [_jsx("strong", { children: r.patient }), " ", _jsx("span", { style: { fontFamily: "'JetBrains Mono'", color: '#a1a1aa', marginLeft: 6 }, children: r.bed })] }) },
                        { title: '可疑药品', dataIndex: 'drug', width: 140, render: (v) => _jsx("strong", { children: v }) },
                        { title: '反应描述', dataIndex: 'reaction', ellipsis: true, render: (v) => _jsx("span", { style: { fontSize: 12, color: '#3f3f46' }, children: v }) },
                        { title: '严重度', dataIndex: 'severity', width: 90, render: (s) => _jsx(StatusPill, { tone: severityConf[s].tone, dot: true, children: severityConf[s].label }) },
                        { title: '关联性', dataIndex: 'causality', width: 80 },
                        { title: '上报人', dataIndex: 'reporter', width: 80 },
                        { title: '状态', dataIndex: 'status', width: 110, render: (s) => _jsx(StatusPill, { tone: statusConf[s].tone, children: statusConf[s].label }) },
                        { title: '上报时间', dataIndex: 'reportedAt', width: 130, render: (v) => _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }, children: fmt(v) }) },
                        { title: '操作', width: 60, align: 'right', render: () => _jsx("a", { style: { color: '#2563eb' }, children: "\u67E5\u770B" }) },
                    ] }) }))] }));
}

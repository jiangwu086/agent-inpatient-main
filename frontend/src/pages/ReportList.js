import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Space, Button, Select, Input, DatePicker, Table } from 'antd';
import { ExportOutlined, FileTextOutlined, PlusOutlined, SearchOutlined, DownloadOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { reports } from '@/mock';
import { StatusPill, Surface, ViewToggle } from '@/components/ui';
import { useViewMode } from '@/hooks/useViewMode';
const { RangePicker } = DatePicker;
const typeConf = {
    prescription_review_summary: { label: '审方汇总', tone: 'info', color: '#2563eb' },
    drug_evaluation: { label: '药品评价', tone: 'accent', color: '#2563eb' },
    adr_signal: { label: 'ADR 信号', tone: 'danger', color: '#dc2626' },
    chronic_disease_followup: { label: '慢病随访', tone: 'info', color: '#2563eb' },
    mtm_plan: { label: 'MTM', tone: 'success', color: '#16a34a' },
    discharge_education: { label: '出院教育', tone: 'neutral', color: '#71717a' },
    special_review: { label: '专项点评', tone: 'warning', color: '#d97706' },
    pharmacy_consultation: { label: '药学会诊', tone: 'accent', color: '#2563eb' },
};
const statusConf = {
    draft: { label: '草稿', tone: 'neutral' },
    pending_review: { label: '待审', tone: 'warning' },
    published: { label: '已发布', tone: 'success' },
    archived: { label: '归档', tone: 'neutral' },
};
function fmt(s) {
    return new Date(s).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}
function ReportCard({ r, navigate }) {
    const tc = typeConf[r.type];
    return (_jsxs(Surface, { hoverable: true, onClick: () => navigate(`/reports/${r.id}`), padding: 14, children: [_jsxs("div", { style: { display: 'flex', gap: 12, marginBottom: 10 }, children: [_jsx("div", { style: {
                            width: 36, height: 36, borderRadius: 6,
                            background: '#fafaf9', color: tc.color,
                            border: '1px solid rgba(9,9,11,0.06)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            flexShrink: 0,
                        }, children: _jsx(FileTextOutlined, { style: { fontSize: 15 } }) }), _jsxs("div", { style: { flex: 1, minWidth: 0 }, children: [_jsx("div", { style: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }, children: _jsxs("code", { style: { fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa' }, children: ["RPT-", r.id] }) }), _jsx("h3", { style: { margin: 0, fontSize: 14, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, children: r.title })] })] }), _jsxs("div", { style: { display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 10 }, children: [_jsx(StatusPill, { tone: tc.tone, children: tc.label }), _jsx(StatusPill, { tone: statusConf[r.status].tone, dot: true, children: statusConf[r.status].label }), _jsx(StatusPill, { tone: "neutral", children: r.agentName })] }), r.summary && (_jsx("p", { style: {
                    margin: '0 0 12px', fontSize: 12, color: '#3f3f46', lineHeight: 1.6,
                    display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden',
                }, children: r.summary })), _jsxs("div", { style: {
                    padding: 10, background: '#fafaf9', borderRadius: 6, marginBottom: 12,
                    display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#71717a',
                }, children: [r.patientName && (_jsxs("div", { children: [_jsx("div", { style: { fontSize: 10, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#a1a1aa', marginBottom: 2 }, children: "\u60A3\u8005" }), _jsx("div", { style: { color: '#09090b', fontWeight: 500 }, children: r.patientName })] })), r.cohortName && (_jsxs("div", { children: [_jsx("div", { style: { fontSize: 10, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#a1a1aa', marginBottom: 2 }, children: "\u7FA4\u7EC4" }), _jsx("div", { style: { color: '#09090b', fontWeight: 500 }, children: r.cohortName })] })), _jsxs("div", { children: [_jsx("div", { style: { fontSize: 10, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#a1a1aa', marginBottom: 2 }, children: "\u521B\u5EFA" }), _jsx("div", { style: { color: '#09090b', fontWeight: 500 }, children: r.creatorName })] })] }), _jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTop: '1px solid rgba(9,9,11,0.04)' }, children: [_jsxs(Space, { size: 8, style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }, children: [_jsx("span", { children: r.deptName }), _jsx("span", { style: { color: '#d4d4d8' }, children: "\u00B7" }), _jsx("span", { children: fmt(r.publishedAt ?? r.createdAt) })] }), _jsx(Space, { size: 4, children: _jsx(Button, { type: "text", size: "small", icon: _jsx(DownloadOutlined, {}), title: "\u4E0B\u8F7D PDF" }) })] })] }));
}
export default function ReportList() {
    const navigate = useNavigate();
    const [view, setView] = useViewMode('reports', 'cards');
    const [status, setStatus] = useState([]);
    const [types, setTypes] = useState([]);
    const [search, setSearch] = useState('');
    const filtered = reports.filter((r) => {
        if (status.length > 0 && !status.includes(r.status))
            return false;
        if (types.length > 0 && !types.includes(r.type))
            return false;
        if (search) {
            const s = search.toLowerCase();
            if (!r.title.toLowerCase().includes(s)
                && !(r.patientName ?? '').toLowerCase().includes(s)
                && !(r.cohortName ?? '').toLowerCase().includes(s))
                return false;
        }
        return true;
    });
    const stCount = (s) => reports.filter((r) => r.status === s).length;
    return (_jsxs("div", { children: [_jsxs("div", { style: {
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    marginBottom: 10, gap: 12, flexWrap: 'wrap',
                }, children: [_jsxs(Space, { wrap: true, size: 6, children: [_jsx(Select, { mode: "multiple", allowClear: true, placeholder: "\u72B6\u6001", value: status, onChange: setStatus, style: { minWidth: 170 }, maxTagCount: "responsive", options: [
                                    { value: 'published', label: `已发布 (${stCount('published')})` },
                                    { value: 'pending_review', label: `待审 (${stCount('pending_review')})` },
                                    { value: 'draft', label: `草稿 (${stCount('draft')})` },
                                    { value: 'archived', label: `归档 (${stCount('archived')})` },
                                ] }), _jsx(Select, { mode: "multiple", allowClear: true, placeholder: "\u7C7B\u578B", value: types, onChange: setTypes, style: { minWidth: 170 }, maxTagCount: "responsive", options: Object.entries(typeConf).map(([v, c]) => ({ value: v, label: c.label })) }), _jsx(RangePicker, { placeholder: ['开始', '结束'] })] }), _jsxs(Space, { size: 8, children: [_jsx(Input, { prefix: _jsx(SearchOutlined, { style: { color: '#a1a1aa', fontSize: 12 } }), placeholder: "\u641C\u7D22\u6807\u9898 / \u60A3\u8005 / \u7FA4\u7EC4", value: search, onChange: (e) => setSearch(e.target.value), style: { width: 240 }, allowClear: true }), _jsx(ViewToggle, { value: view, onChange: setView }), _jsx(Button, { icon: _jsx(ExportOutlined, {}), children: "\u6279\u91CF\u5BFC\u51FA" }), _jsx(Button, { type: "primary", icon: _jsx(PlusOutlined, {}), children: "\u65B0\u5EFA\u62A5\u544A" })] })] }), _jsxs("div", { style: { marginBottom: 10, fontSize: 12, color: '#71717a' }, children: ["\u5171 ", _jsx("strong", { style: { color: '#09090b', fontFamily: "'JetBrains Mono'" }, children: reports.length }), " \u4EFD", _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), _jsxs("span", { style: { color: '#16a34a' }, children: [stCount('published'), " \u5DF2\u53D1\u5E03"] }), _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), _jsxs("span", { style: { color: '#d97706' }, children: [stCount('pending_review'), " \u5F85\u5BA1"] }), _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), _jsxs("span", { style: { color: '#71717a' }, children: [stCount('draft'), " \u8349\u7A3F"] }), _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), "\u663E\u793A ", _jsx("strong", { style: { color: '#09090b', fontFamily: "'JetBrains Mono'" }, children: filtered.length }), " \u4EFD"] }), view === 'cards' && (_jsx("div", { style: { display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }, children: filtered.map((r) => _jsx(ReportCard, { r: r, navigate: navigate }, r.id)) })), view === 'list' && (_jsx(Surface, { padding: 0, children: _jsx(Table, { dataSource: filtered, rowKey: "id", size: "middle", pagination: { pageSize: 20 }, onRow: (r) => ({ onClick: () => navigate(`/reports/${r.id}`), style: { cursor: 'pointer' } }), columns: [
                        { title: '编号', dataIndex: 'id', width: 100, render: (v) => _jsxs("code", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#2563eb' }, children: ["RPT-", v] }) },
                        { title: '标题', render: (_, r) => _jsxs("div", { children: [_jsx("div", { style: { fontWeight: 500 }, children: r.title }), r.summary && _jsx("div", { style: { fontSize: 11, color: '#71717a', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 500 }, children: r.summary })] }) },
                        { title: '类型', dataIndex: 'type', width: 100, render: (t) => _jsx(StatusPill, { tone: typeConf[t].tone, children: typeConf[t].label }) },
                        { title: '智能体', dataIndex: 'agentName', width: 140 },
                        { title: '目标', width: 150, render: (_, r) => r.patientName ? _jsx(StatusPill, { tone: "neutral", children: r.patientName }) : r.cohortName ? _jsx(StatusPill, { tone: "info", children: r.cohortName }) : _jsx("span", { style: { color: '#cbd5e1' }, children: "\u2014" }) },
                        { title: '创建人', dataIndex: 'creatorName', width: 80 },
                        { title: '状态', dataIndex: 'status', width: 90, render: (s) => _jsx(StatusPill, { tone: statusConf[s].tone, dot: true, children: statusConf[s].label }) },
                        { title: '时间', width: 110, render: (_, r) => _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }, children: fmt(r.publishedAt ?? r.createdAt) }) },
                        { title: '操作', width: 60, align: 'right', render: (_, r) => _jsx("a", { onClick: (e) => { e.stopPropagation(); navigate(`/reports/${r.id}`); }, style: { color: '#2563eb' }, children: "\u67E5\u770B" }) },
                    ] }) }))] }));
}

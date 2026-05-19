import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Space, Button, Table, Select } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { agents } from '@/mock';
import { stageInfo } from '@/mock/agents';
import { StatusPill, Surface, ViewToggle } from '@/components/ui';
import { useViewMode } from '@/hooks/useViewMode';
const statusTone = (s) => {
    if (s === 'active')
        return 'success';
    if (s === 'canary')
        return 'info';
    if (s === 'testing')
        return 'warning';
    return 'neutral';
};
const statusLabel = (s, canaryPct) => {
    if (s === 'canary')
        return `灰度 ${canaryPct}%`;
    return { active: '已启用', testing: '测试中', draft: '草稿', paused: '暂停', archived: '归档' }[s] ?? s;
};
function AgentCard({ a }) {
    const navigate = useNavigate();
    return (_jsxs(Surface, { hoverable: true, onClick: () => navigate(`/agents/${a.id}`), style: { marginBottom: 0 }, children: [_jsx("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }, children: _jsxs("div", { style: { flex: 1 }, children: [_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }, children: [_jsx("h3", { style: { margin: 0, fontSize: 15, fontWeight: 600, color: '#0f172a' }, children: a.name }), _jsxs("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#94a3b8' }, children: ["v", a.currentVersion] })] }), _jsxs("div", { style: { display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }, children: [_jsx(StatusPill, { tone: statusTone(a.status), dot: true, children: statusLabel(a.status, a.canaryPct) }), a.stages.map((s) => (_jsx(StatusPill, { tone: "accent", children: stageInfo[s].label }, s)))] }), a.description && (_jsx("div", { style: { fontSize: 12, color: '#64748b', lineHeight: 1.55, marginBottom: 12, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }, children: a.description }))] }) }), _jsxs("div", { style: {
                    display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12,
                    padding: 12, background: '#fafaf9', borderRadius: 6, border: '1px solid #f1f5f9',
                    fontFamily: "'JetBrains Mono'",
                }, children: [_jsxs("div", { children: [_jsx("div", { style: { fontSize: 10, color: '#94a3b8', letterSpacing: '0.08em', textTransform: 'uppercase' }, children: "7d \u8C03\u7528" }), _jsx("div", { style: { fontSize: 17, fontWeight: 600, color: '#0f172a', marginTop: 2 }, children: a.invocations7d.toLocaleString() })] }), _jsxs("div", { children: [_jsx("div", { style: { fontSize: 10, color: '#94a3b8', letterSpacing: '0.08em', textTransform: 'uppercase' }, children: "\u91C7\u7EB3\u7387" }), _jsx("div", { style: { fontSize: 17, fontWeight: 600, color: a.acceptanceRate ? '#15803d' : '#cbd5e1', marginTop: 2 }, children: a.acceptanceRate ? `${Math.round(a.acceptanceRate * 100)}%` : '—' })] }), _jsxs("div", { children: [_jsx("div", { style: { fontSize: 10, color: '#94a3b8', letterSpacing: '0.08em', textTransform: 'uppercase' }, children: "\u5E73\u5747\u8017\u65F6" }), _jsx("div", { style: { fontSize: 17, fontWeight: 600, color: '#0f172a', marginTop: 2 }, children: a.avgDurationMs ? `${(a.avgDurationMs / 1000).toFixed(1)}s` : '—' })] })] }), a.status === 'canary' && a.canaryPct && (_jsxs("div", { style: { marginTop: 10, padding: '6px 10px', background: '#dbeafe', borderRadius: 4 }, children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 4 }, children: [_jsx("span", { style: { color: '#1e40af', fontWeight: 500 }, children: "\u7070\u5EA6\u53D1\u5E03\u4E2D" }), _jsxs("span", { style: { fontFamily: "'JetBrains Mono'", color: '#1e40af' }, children: [a.canaryPct, "%"] })] }), _jsx("div", { style: { height: 4, background: '#bfdbfe', borderRadius: 2, overflow: 'hidden' }, children: _jsx("div", { style: { width: `${a.canaryPct}%`, height: '100%', background: '#3b82f6', transition: 'width 400ms' } }) })] }))] }));
}
export default function AgentList() {
    const navigate = useNavigate();
    const [view, setView] = useViewMode('agents', 'cards');
    const [stages, setStages] = useState([]);
    const [statuses, setStatuses] = useState([]);
    const filtered = agents.filter((a) => {
        if (stages.length > 0 && !stages.some((s) => a.stages.includes(s)))
            return false;
        if (statuses.length > 0 && !statuses.includes(a.status))
            return false;
        return true;
    });
    const stageCount = (s) => agents.filter((a) => a.stages.includes(s)).length;
    const statCount = (s) => agents.filter((a) => a.status === s).length;
    return (_jsxs("div", { children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 12, flexWrap: 'wrap' }, children: [_jsxs(Space, { wrap: true, size: 6, children: [_jsx(Select, { mode: "multiple", allowClear: true, placeholder: "\u9636\u6BB5", value: stages, onChange: setStages, style: { minWidth: 200 }, maxTagCount: "responsive", options: ['admission', 'inpatient', 'discharge', 'post_discharge', 'cross_stage'].map((s) => ({
                                    value: s, label: `${stageInfo[s].label} (${stageCount(s)})`,
                                })) }), _jsx(Select, { mode: "multiple", allowClear: true, placeholder: "\u72B6\u6001", value: statuses, onChange: setStatuses, style: { minWidth: 180 }, maxTagCount: "responsive", options: [
                                    { value: 'active', label: `已启用 (${statCount('active')})` },
                                    { value: 'canary', label: `灰度 (${statCount('canary')})` },
                                    { value: 'testing', label: `测试中 (${statCount('testing')})` },
                                    { value: 'draft', label: `草稿 (${statCount('draft')})` },
                                    { value: 'paused', label: `暂停 (${statCount('paused')})` },
                                ] })] }), _jsxs(Space, { size: 8, children: [_jsx(ViewToggle, { value: view, onChange: setView }), _jsx(Button, { type: "primary", icon: _jsx(PlusOutlined, {}), onClick: () => navigate('/agents/new'), children: "\u65B0\u5EFA\u667A\u80FD\u4F53" })] })] }), _jsxs("div", { style: { marginBottom: 10, fontSize: 12, color: '#71717a' }, children: ["\u5171 ", _jsx("strong", { style: { color: '#09090b', fontFamily: "'JetBrains Mono'" }, children: agents.length }), " \u4E2A", _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), _jsxs("span", { style: { color: '#16a34a' }, children: [statCount('active'), " \u5DF2\u542F\u7528"] }), _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), _jsxs("span", { style: { color: '#2563eb' }, children: [statCount('canary'), " \u7070\u5EA6"] }), _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), _jsxs("span", { style: { color: '#d97706' }, children: [statCount('testing'), " \u6D4B\u8BD5"] }), _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), _jsxs("span", { style: { color: '#71717a' }, children: [statCount('draft'), " \u8349\u7A3F"] }), _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), "\u663E\u793A ", _jsx("strong", { style: { color: '#09090b', fontFamily: "'JetBrains Mono'" }, children: filtered.length }), " \u4E2A"] }), view === 'cards' && (_jsx("div", { style: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }, children: filtered.map((a) => _jsx(AgentCard, { a: a }, a.id)) })), view === 'list' && (_jsx(Surface, { padding: 0, children: _jsx(Table, { dataSource: filtered, rowKey: "id", size: "middle", pagination: { pageSize: 20 }, onRow: (a) => ({ onClick: () => navigate(`/agents/${a.id}`), style: { cursor: 'pointer' } }), columns: [
                        { title: '智能体', render: (_, a) => (_jsxs("div", { children: [_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 6 }, children: [_jsx("strong", { children: a.name }), _jsxs("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#a1a1aa' }, children: ["v", a.currentVersion] })] }), a.description && _jsx("div", { style: { fontSize: 11, color: '#71717a', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 400 }, children: a.description })] })) },
                        { title: '分类', dataIndex: 'category', width: 120, render: (v) => _jsx(StatusPill, { tone: "accent", children: v }) },
                        { title: '阶段', dataIndex: 'stages', width: 200, render: (s) => _jsx(Space, { size: 4, children: s.map((x) => _jsx(StatusPill, { tone: "neutral", children: stageInfo[x].label }, x)) }) },
                        { title: '状态', dataIndex: 'status', width: 100, render: (s, a) => _jsx(StatusPill, { tone: statusTone(s), dot: true, children: statusLabel(s, a.canaryPct) }) },
                        { title: '7d 调用', dataIndex: 'invocations7d', width: 90, render: (v) => _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 12 }, children: v.toLocaleString() }) },
                        { title: '采纳率', dataIndex: 'acceptanceRate', width: 90, render: (v) => v ? _jsxs("span", { style: { fontFamily: "'JetBrains Mono'", color: '#16a34a' }, children: [Math.round(v * 100), "%"] }) : _jsx("span", { style: { color: '#cbd5e1' }, children: "\u2014" }) },
                        { title: '耗时', dataIndex: 'avgDurationMs', width: 80, render: (v) => v ? _jsxs("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 12 }, children: [(v / 1000).toFixed(1), "s"] }) : _jsx("span", { style: { color: '#cbd5e1' }, children: "\u2014" }) },
                        { title: '操作', width: 60, align: 'right', render: (_, a) => (_jsx("a", { onClick: (e) => { e.stopPropagation(); navigate(`/agents/${a.id}`); }, style: { color: '#2563eb' }, children: "\u67E5\u770B" })) },
                    ] }) }))] }));
}

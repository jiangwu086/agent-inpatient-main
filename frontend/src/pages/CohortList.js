import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Space, Button, Avatar, Table, Select } from 'antd';
import { PlusOutlined, EditOutlined, BellOutlined, PlayCircleOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { cohorts } from '@/mock';
import { StatusPill, Surface, ViewToggle } from '@/components/ui';
import { useViewMode } from '@/hooks/useViewMode';
function CohortCard({ c }) {
    const navigate = useNavigate();
    const attentionPct = Math.round((c.riskDistribution.high + c.riskDistribution.medium) / c.memberCount * 100);
    return (_jsxs(Surface, { hoverable: true, onClick: () => navigate('/cohorts/' + c.id), style: { marginBottom: 12 }, children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }, children: [_jsxs("div", { style: { flex: 1 }, children: [_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }, children: [_jsx(StatusPill, { tone: c.type === 'dynamic' ? 'accent' : 'neutral', children: c.type === 'dynamic' ? '动态群组' : '静态快照' }), c.isSubscribed && _jsx(StatusPill, { tone: "info", dot: true, children: "\u5DF2\u8BA2\u9605" }), _jsx("h3", { style: { margin: 0, fontSize: 16, fontWeight: 600, color: '#0f172a', letterSpacing: '-0.01em' }, children: c.name })] }), c.description && _jsx("p", { style: { margin: '0 0 12px', color: '#64748b', fontSize: 13 }, children: c.description })] }), _jsxs(Space, { children: [_jsx(Button, { size: "small", type: "primary", icon: _jsx(PlayCircleOutlined, {}), children: "\u7ACB\u5373\u6267\u884C" }), _jsx(Button, { size: "small", icon: _jsx(EditOutlined, {}), children: "\u7F16\u8F91" }), _jsx(Button, { size: "small", type: "text", icon: _jsx(BellOutlined, {}) })] })] }), _jsxs("div", { style: {
                    display: 'grid', gridTemplateColumns: 'auto 1fr auto auto', gap: 16, alignItems: 'center',
                    padding: 14, background: '#fafaf9', borderRadius: 6, border: '1px solid #f1f5f9',
                }, children: [_jsxs("div", { children: [_jsx("div", { style: { fontSize: 11, color: '#64748b', letterSpacing: '0.08em', textTransform: 'uppercase' }, children: "\u6210\u5458" }), _jsx("div", { style: { fontFamily: "'JetBrains Mono'", fontSize: 24, fontWeight: 600, color: '#0f172a', letterSpacing: '-0.02em', lineHeight: 1 }, children: c.memberCount })] }), _jsxs("div", { children: [_jsx("div", { style: { fontSize: 11, color: '#64748b', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 6 }, children: "\u98CE\u9669\u5206\u5E03" }), _jsxs("div", { style: { display: 'flex', height: 8, borderRadius: 4, overflow: 'hidden', background: '#f1f5f9' }, children: [_jsx("div", { style: { width: `${(c.riskDistribution.high / c.memberCount) * 100}%`, background: '#b91c1c' } }), _jsx("div", { style: { width: `${(c.riskDistribution.medium / c.memberCount) * 100}%`, background: '#b45309' } }), _jsx("div", { style: { width: `${(c.riskDistribution.low / c.memberCount) * 100}%`, background: '#ca8a04' } }), _jsx("div", { style: { width: `${(c.riskDistribution.normal / c.memberCount) * 100}%`, background: '#15803d' } })] }), _jsxs("div", { style: { display: 'flex', gap: 12, marginTop: 8, fontSize: 11, fontFamily: "'JetBrains Mono'" }, children: [_jsxs("span", { style: { color: '#b91c1c' }, children: ["\u25CF ", c.riskDistribution.high] }), _jsxs("span", { style: { color: '#b45309' }, children: ["\u25CF ", c.riskDistribution.medium] }), _jsxs("span", { style: { color: '#ca8a04' }, children: ["\u25CF ", c.riskDistribution.low] }), _jsxs("span", { style: { color: '#15803d' }, children: ["\u25CF ", c.riskDistribution.normal] })] })] }), _jsxs("div", { style: { textAlign: 'right' }, children: [_jsx("div", { style: { fontSize: 11, color: '#64748b', letterSpacing: '0.08em', textTransform: 'uppercase' }, children: "\u9700\u5173\u6CE8" }), _jsxs("div", { style: { fontFamily: "'JetBrains Mono'", fontSize: 20, fontWeight: 600, color: attentionPct > 30 ? '#b91c1c' : '#0f172a' }, children: [attentionPct, "%"] })] }), _jsxs("div", { style: { textAlign: 'right', minWidth: 110 }, children: [_jsx("div", { style: { fontSize: 11, color: '#64748b', marginBottom: 2 }, children: "\u6700\u540E\u6267\u884C" }), _jsx("div", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#0f172a' }, children: new Date(c.lastRefreshedAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) })] })] }), _jsx("div", { style: { marginTop: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, children: _jsxs(Space, { size: 6, style: { fontSize: 11, color: '#94a3b8' }, children: [_jsx(Avatar, { size: 20, style: { background: '#2563eb', fontSize: 10 }, children: c.ownerName.charAt(0) }), _jsx("span", { children: c.ownerName }), _jsx("span", { children: "\u00B7" }), _jsxs("span", { children: [c.subscriberCount ?? 0, " \u4EBA\u8BA2\u9605"] })] }) })] }));
}
function CohortTable({ data }) {
    const navigate = useNavigate();
    return (_jsx(Surface, { padding: 0, children: _jsx(Table, { dataSource: data, rowKey: "id", size: "middle", pagination: { pageSize: 20 }, onRow: (c) => ({ onClick: () => navigate('/cohorts/' + c.id), style: { cursor: 'pointer' } }), columns: [
                { title: '群组', render: (_, c) => (_jsxs("div", { children: [_jsx("div", { style: { fontWeight: 500 }, children: c.name }), c.description && _jsx("div", { style: { fontSize: 11, color: '#71717a', marginTop: 2 }, children: c.description })] })) },
                { title: '类型', dataIndex: 'type', width: 90, render: (t) => _jsx(StatusPill, { tone: t === 'dynamic' ? 'accent' : 'neutral', children: t === 'dynamic' ? '动态' : '静态' }) },
                { title: '成员', dataIndex: 'memberCount', width: 80, render: (v) => _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontWeight: 600 }, children: v }) },
                { title: '风险分布', width: 240, render: (_, c) => (_jsxs(Space, { size: 4, children: [_jsxs("span", { style: { fontFamily: "'JetBrains Mono'", color: '#dc2626', fontSize: 11 }, children: ["\u25CF ", c.riskDistribution.high] }), _jsxs("span", { style: { fontFamily: "'JetBrains Mono'", color: '#d97706', fontSize: 11 }, children: ["\u25CF ", c.riskDistribution.medium] }), _jsxs("span", { style: { fontFamily: "'JetBrains Mono'", color: '#ca8a04', fontSize: 11 }, children: ["\u25CF ", c.riskDistribution.low] }), _jsxs("span", { style: { fontFamily: "'JetBrains Mono'", color: '#16a34a', fontSize: 11 }, children: ["\u25CF ", c.riskDistribution.normal] })] })) },
                { title: '负责人', dataIndex: 'ownerName', width: 90 },
                { title: '订阅', dataIndex: 'subscriberCount', width: 70, render: (v) => v ? _jsx("span", { style: { fontFamily: "'JetBrains Mono'" }, children: v }) : _jsx("span", { style: { color: '#cbd5e1' }, children: "\u2014" }) },
                { title: '最近执行', dataIndex: 'lastRefreshedAt', width: 140, render: (v) => _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }, children: new Date(v).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) }) },
                { title: '操作', width: 60, align: 'right', render: (_, c) => (_jsx("a", { onClick: (e) => { e.stopPropagation(); navigate(`/cohorts/${c.id}`); }, style: { color: '#2563eb' }, children: "\u67E5\u770B" })) },
            ] }) }));
}
export default function CohortList() {
    const navigate = useNavigate();
    const [view, setView] = useViewMode('cohorts', 'cards');
    const [scope, setScope] = useState(['mine']);
    const [type, setType] = useState([]);
    const mineCount = cohorts.filter((c) => c.ownerName === '张药师').length;
    const subCount = cohorts.filter((c) => c.isSubscribed).length;
    const deptCount = cohorts.filter((c) => c.visibility !== 'private').length;
    const filtered = cohorts.filter((c) => {
        if (scope.length > 0) {
            const ok = scope.some((s) => {
                if (s === 'mine')
                    return c.ownerName === '张药师';
                if (s === 'sub')
                    return c.isSubscribed;
                if (s === 'dept')
                    return c.visibility !== 'private';
                if (s === 'all')
                    return true;
                return false;
            });
            if (!ok)
                return false;
        }
        if (type.length > 0 && !type.includes(c.type))
            return false;
        return true;
    });
    return (_jsxs("div", { children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 12, flexWrap: 'wrap' }, children: [_jsxs(Space, { size: 6, wrap: true, children: [_jsx(Select, { mode: "multiple", allowClear: true, placeholder: "\u8303\u56F4", value: scope, onChange: setScope, style: { minWidth: 200 }, maxTagCount: "responsive", options: [
                                    { value: 'mine', label: `我创建的 (${mineCount})` },
                                    { value: 'sub', label: `我订阅的 (${subCount})` },
                                    { value: 'dept', label: `科室共享 (${deptCount})` },
                                    { value: 'all', label: `全部 (${cohorts.length})` },
                                ] }), _jsx(Select, { mode: "multiple", allowClear: true, placeholder: "\u7C7B\u578B", value: type, onChange: setType, style: { minWidth: 160 }, maxTagCount: "responsive", options: [
                                    { value: 'dynamic', label: `动态 (${cohorts.filter((c) => c.type === 'dynamic').length})` },
                                    { value: 'static', label: `静态 (${cohorts.filter((c) => c.type === 'static').length})` },
                                ] })] }), _jsxs(Space, { size: 8, children: [_jsx(ViewToggle, { value: view, onChange: setView }), _jsx(Button, { type: "primary", icon: _jsx(PlusOutlined, {}), onClick: () => navigate('/cohorts/new'), children: "\u521B\u5EFA\u7FA4\u7EC4" })] })] }), _jsxs("div", { style: { marginBottom: 10, fontSize: 12, color: '#71717a' }, children: ["\u5171 ", _jsx("strong", { style: { color: '#09090b', fontFamily: "'JetBrains Mono'" }, children: cohorts.length }), " \u4E2A", _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), "\u6211\u521B\u5EFA ", _jsx("strong", { style: { color: '#09090b', fontFamily: "'JetBrains Mono'" }, children: mineCount }), _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), "\u6211\u8BA2\u9605 ", _jsx("strong", { style: { color: '#09090b', fontFamily: "'JetBrains Mono'" }, children: subCount }), _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), "\u79D1\u5BA4\u5171\u4EAB ", _jsx("strong", { style: { color: '#09090b', fontFamily: "'JetBrains Mono'" }, children: deptCount }), _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), "\u663E\u793A ", _jsx("strong", { style: { color: '#09090b', fontFamily: "'JetBrains Mono'" }, children: filtered.length }), " \u4E2A"] }), view === 'cards' && _jsx("div", { children: filtered.map((c) => _jsx(CohortCard, { c: c }, c.id)) }), view === 'list' && _jsx(CohortTable, { data: filtered })] }));
}

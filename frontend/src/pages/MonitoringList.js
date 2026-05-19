import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Space, Button, Select, Avatar, Tooltip, Table } from 'antd';
import { PlayCircleOutlined, ArrowRightOutlined, EyeInvisibleOutlined, ClockCircleOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { patients } from '@/mock';
import { RiskBadge, StatusPill, Surface, ViewToggle } from '@/components/ui';
import { useViewMode } from '@/hooks/useViewMode';
function MonitoringCard({ t, navigate }) {
    return (_jsxs(Surface, { hoverable: true, onClick: () => navigate(`/patients/${t.patient.id}`), padding: 14, children: [_jsxs("div", { style: { display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 12 }, children: [_jsx(Avatar, { size: 36, style: {
                            background: t.patient.gender === 'male' ? 'linear-gradient(135deg, #2563eb, #3b82f6)' : 'linear-gradient(135deg, #be185d, #ec4899)',
                            fontSize: 14, fontWeight: 600, flexShrink: 0,
                        }, children: t.patient.name.charAt(0) }), _jsxs("div", { style: { flex: 1, minWidth: 0 }, children: [_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }, children: [_jsx("h3", { style: { margin: 0, fontSize: 14, fontWeight: 600, color: '#09090b' }, children: t.patient.name }), _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }, children: t.patient.age })] }), _jsxs(Space, { size: 4, children: [_jsxs(StatusPill, { tone: "accent", children: ["\u5E8A ", t.patient.bedNo] }), _jsx(StatusPill, { tone: "neutral", children: t.patient.deptName })] })] }), _jsx(RiskBadge, { level: t.patient.riskLevel })] }), _jsxs("div", { style: {
                    padding: '10px 12px', background: '#fafaf9', borderRadius: 6, marginBottom: 12,
                    borderLeft: `2px solid ${t.patient.riskLevel === 'high' ? '#dc2626' : t.patient.riskLevel === 'medium' ? '#d97706' : '#2563eb'}`,
                }, children: [_jsx("div", { style: { fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#a1a1aa', marginBottom: 3 }, children: "\u76D1\u62A4\u4EFB\u52A1" }), _jsx("div", { style: { fontSize: 13, fontWeight: 500, color: '#09090b' }, children: t.taskTitle }), _jsxs("div", { style: { fontSize: 11, color: '#71717a', marginTop: 4 }, children: ["\u6765\u6E90 \u00B7 ", t.cohortName] })] }), _jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTop: '1px solid rgba(9,9,11,0.04)' }, children: [_jsxs(Space, { size: 6, style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }, children: [_jsx(ClockCircleOutlined, { style: { fontSize: 11 } }), _jsxs("span", { children: ["\u5206\u914D ", t.assignedAt] }), _jsx("span", { style: { color: '#d4d4d8' }, children: "\u00B7" }), _jsx(Tooltip, { title: "\u670D\u52A1\u7EA7\u522B\u534F\u8BAE\u54CD\u5E94\u65F6\u95F4", children: _jsxs("span", { style: { color: t.patient.riskLevel === 'high' ? '#dc2626' : '#71717a' }, children: ["SLA ", t.sla] }) })] }), _jsxs(Space, { size: 4, children: [_jsx(Button, { type: "text", size: "small", icon: _jsx(EyeInvisibleOutlined, {}), title: "\u5FFD\u7565" }), _jsx(Button, { type: "primary", size: "small", icon: _jsx(ArrowRightOutlined, {}), children: "\u5904\u7406" })] })] })] }));
}
export default function MonitoringList() {
    const navigate = useNavigate();
    const [view, setView] = useViewMode('monitoring', 'cards');
    const [risk, setRisk] = useState('all');
    const flagged = patients.filter((p) => p.aiAlerts > 0);
    const tasks = flagged.map((p, i) => ({
        id: 8000 + i, patient: p,
        taskTitle: `${p.aiAlerts} 条 AI 监护提示`,
        cohortName: p.deptName.includes('ICU') ? '心内 ICU 在院' : 'eGFR<60 + 抗菌药物',
        assignedAt: '今日 08:00',
        sla: p.riskLevel === 'high' ? '2h 内' : '24h 内',
    }));
    const filtered = risk === 'all' ? tasks : tasks.filter((t) => t.patient.riskLevel === risk);
    const rCount = (r) => tasks.filter((t) => t.patient.riskLevel === r).length;
    return (_jsxs("div", { children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 12, flexWrap: 'wrap' }, children: [_jsxs(Space, { wrap: true, size: 6, children: [_jsx(Select, { mode: "multiple", allowClear: true, placeholder: "\u98CE\u9669", value: risk === 'all' ? [] : [risk], onChange: (v) => setRisk(v.length > 0 ? v[v.length - 1] : 'all'), style: { minWidth: 170 }, maxTagCount: "responsive", options: [
                                    { value: 'high', label: `高危 (${rCount('high')})` },
                                    { value: 'medium', label: `中危 (${rCount('medium')})` },
                                    { value: 'low', label: `关注 (${rCount('low')})` },
                                    { value: 'normal', label: `正常 (${rCount('normal')})` },
                                ] }), _jsx(Select, { allowClear: true, placeholder: "\u7FA4\u7EC4", style: { minWidth: 200 }, options: [{ value: 'icu', label: '心内 ICU 在院' }, { value: 'egfr', label: 'eGFR<60 + 抗菌药物' }] }), _jsx(Select, { defaultValue: "pending", style: { minWidth: 120 }, options: [{ value: 'pending', label: '待处理' }, { value: 'handled', label: '已处理' }, { value: 'dismissed', label: '已忽略' }] })] }), _jsxs(Space, { size: 8, children: [_jsx(ViewToggle, { value: view, onChange: setView }), _jsx(Button, { children: "\u5BFC\u51FA\u62A5\u544A" }), _jsx(Button, { type: "primary", icon: _jsx(PlayCircleOutlined, {}), children: "\u6279\u91CF\u6267\u884C\u7FA4\u7EC4" })] })] }), _jsxs("div", { style: { marginBottom: 10, fontSize: 12, color: '#71717a' }, children: ["\u5171 ", _jsx("strong", { style: { color: '#09090b', fontFamily: "'JetBrains Mono'" }, children: tasks.length }), " \u4EFB\u52A1", _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), _jsxs("span", { style: { color: '#dc2626' }, children: [rCount('high'), " \u9AD8\u5371"] }), _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), _jsxs("span", { style: { color: '#d97706' }, children: [rCount('medium'), " \u4E2D\u5371"] }), _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), _jsxs("span", { style: { color: '#2563eb' }, children: [rCount('low'), " \u5173\u6CE8"] }), _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), "\u663E\u793A ", _jsx("strong", { style: { color: '#09090b', fontFamily: "'JetBrains Mono'" }, children: filtered.length })] }), view === 'cards' && (_jsx("div", { style: { display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }, children: filtered.map((t) => _jsx(MonitoringCard, { t: t, navigate: navigate }, t.id)) })), view === 'list' && (_jsx(Surface, { padding: 0, children: _jsx(Table, { dataSource: filtered, rowKey: "id", size: "middle", pagination: { pageSize: 20 }, onRow: (t) => ({ onClick: () => navigate(`/patients/${t.patient.id}`), style: { cursor: 'pointer' } }), columns: [
                        { title: '风险', width: 80, render: (_, t) => _jsx(RiskBadge, { level: t.patient.riskLevel }) },
                        { title: '患者', width: 180, render: (_, t) => (_jsxs(Space, { children: [_jsx(Avatar, { size: 26, style: { background: t.patient.gender === 'male' ? 'linear-gradient(135deg, #2563eb, #3b82f6)' : 'linear-gradient(135deg, #be185d, #ec4899)', fontSize: 11, fontWeight: 600 }, children: t.patient.name.charAt(0) }), _jsxs("div", { children: [_jsx("div", { style: { fontWeight: 500 }, children: t.patient.name }), _jsxs("div", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }, children: [t.patient.bedNo, " \u00B7 ", t.patient.deptName] })] })] })) },
                        { title: '任务', dataIndex: 'taskTitle', render: (v) => _jsx(StatusPill, { tone: "info", dot: true, children: v }) },
                        { title: '群组', dataIndex: 'cohortName', render: (v) => _jsx("span", { style: { fontSize: 12, color: '#475569' }, children: v }) },
                        { title: '分配', dataIndex: 'assignedAt', width: 100, render: (v) => _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }, children: v }) },
                        { title: 'SLA', dataIndex: 'sla', width: 80, render: (v) => _jsx(StatusPill, { tone: "neutral", children: v }) },
                        { title: '操作', width: 60, align: 'right', render: (_, t) => (_jsx("a", { onClick: (e) => { e.stopPropagation(); navigate(`/patients/${t.patient.id}`); }, style: { color: '#2563eb' }, children: "\u67E5\u770B" })) },
                    ] }) }))] }));
}

import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// 单个 agent 的执行历史 (/agents/:id/executions)
import { Table, Space, Button, Select } from 'antd';
import { ArrowLeftOutlined, ExportOutlined } from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { agents } from '@/mock';
import { Surface, PageTitle, StatusPill, Metric } from '@/components/ui';
const executions = [
    { id: 'exec-9912', patient: '王某某 02-15', trigger: 'event', status: 'completed', risk: 'high', duration: 2.8, tokens: 770, accepted: true, occurredAt: '2026-05-19T09:32:00Z' },
    { id: 'exec-9908', patient: '李某某 03-08', trigger: 'event', status: 'completed', risk: 'high', duration: 2.4, tokens: 680, accepted: true, occurredAt: '2026-05-19T09:08:00Z' },
    { id: 'exec-9905', patient: '赵某某 01-22', trigger: 'event', status: 'completed', risk: 'high', duration: 3.1, tokens: 720, accepted: true, occurredAt: '2026-05-19T08:42:00Z' },
    { id: 'exec-9902', patient: '钱某某 04-05', trigger: 'event', status: 'completed', risk: 'normal', duration: 2.6, tokens: 510, accepted: true, occurredAt: '2026-05-19T07:30:00Z' },
    { id: 'exec-9889', patient: '孙某某 02-09', trigger: 'manual', status: 'completed', risk: 'medium', duration: 3.4, tokens: 620, accepted: false, occurredAt: '2026-05-18T16:15:00Z' },
    { id: 'exec-9876', patient: '吴某某 03-15', trigger: 'cohort', status: 'failed', risk: '', duration: 5.2, tokens: 0, accepted: false, occurredAt: '2026-05-18T10:30:00Z' },
];
export default function AgentExecutionHistory() {
    const { id } = useParams();
    const navigate = useNavigate();
    const agent = agents.find((a) => String(a.id) === id) ?? agents[0];
    const acceptanceRate = executions.filter((e) => e.status === 'completed' && e.accepted).length / executions.filter((e) => e.status === 'completed').length;
    return (_jsxs("div", { children: [_jsx("div", { style: { marginBottom: 16 }, children: _jsx(Button, { type: "text", icon: _jsx(ArrowLeftOutlined, {}), onClick: () => navigate(`/agents/${id}`), children: "\u667A\u80FD\u4F53\u8BE6\u60C5" }) }), _jsx(PageTitle, { eyebrow: agent.category, title: `${agent.name} · 执行历史`, description: `v${agent.currentVersion} · 共 ${executions.length} 次记录 · 近 7 天数据`, action: _jsx(Button, { icon: _jsx(ExportOutlined, {}), children: "\u5BFC\u51FA" }) }), _jsxs("div", { style: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }, children: [_jsx(Surface, { children: _jsx(Metric, { label: "\u6267\u884C\u6B21\u6570", value: executions.length }) }), _jsx(Surface, { children: _jsx(Metric, { label: "\u91C7\u7EB3\u7387", value: `${Math.round(acceptanceRate * 100)}%`, accent: "success" }) }), _jsx(Surface, { children: _jsx(Metric, { label: "\u5E73\u5747\u8017\u65F6", value: `${(executions.reduce((s, e) => s + e.duration, 0) / executions.length).toFixed(1)}s` }) }), _jsx(Surface, { children: _jsx(Metric, { label: "\u5931\u8D25\u7387", value: `${Math.round(executions.filter((e) => e.status === 'failed').length / executions.length * 100)}%`, accent: "danger" }) })] }), _jsxs(Surface, { padding: 0, children: [_jsx("div", { style: { padding: '14px 20px', borderBottom: '1px solid #e2e8f0' }, children: _jsxs(Space, { children: [_jsx(Select, { defaultValue: "all", style: { width: 130 }, options: [{ value: 'all', label: '所有触发' }, { value: 'event', label: '事件' }, { value: 'manual', label: '人工' }] }), _jsx(Select, { defaultValue: "all", style: { width: 130 }, options: [{ value: 'all', label: '所有状态' }, { value: 'completed', label: '完成' }, { value: 'failed', label: '失败' }] })] }) }), _jsx(Table, { dataSource: executions, rowKey: "id", size: "middle", pagination: false, columns: [
                            { title: 'Exec ID', dataIndex: 'id', width: 130, render: (v) => _jsx("code", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#2563eb' }, children: v }) },
                            { title: '患者', dataIndex: 'patient', width: 150 },
                            { title: '触发', dataIndex: 'trigger', width: 80, render: (t) => _jsx(StatusPill, { tone: "neutral", children: t === 'event' ? '事件' : t === 'manual' ? '人工' : '群组' }) },
                            { title: '状态', dataIndex: 'status', width: 90, render: (s) => _jsx(StatusPill, { tone: s === 'completed' ? 'success' : s === 'failed' ? 'danger' : 'info', dot: true, children: s === 'completed' ? '完成' : s === 'failed' ? '失败' : '运行中' }) },
                            { title: '输出风险', dataIndex: 'risk', width: 100, render: (r) => r ? _jsx(StatusPill, { tone: r === 'high' ? 'danger' : r === 'medium' ? 'warning' : 'success', children: r === 'high' ? '高' : r === 'medium' ? '中' : '正常' }) : _jsx("span", { style: { color: '#cbd5e1' }, children: "\u2014" }) },
                            { title: '耗时', dataIndex: 'duration', width: 70, render: (v) => _jsxs("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 12 }, children: [v, "s"] }) },
                            { title: 'Tokens', dataIndex: 'tokens', width: 80, render: (v) => _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 12 }, children: v }) },
                            { title: '药师采纳', dataIndex: 'accepted', width: 90, render: (v, r) => r.status === 'failed' ? _jsx("span", { style: { color: '#cbd5e1' }, children: "\u2014" }) : v ? _jsx(StatusPill, { tone: "success", children: "\u91C7\u7EB3" }) : _jsx(StatusPill, { tone: "neutral", children: "\u672A\u91C7\u7EB3" }) },
                            { title: '时间', dataIndex: 'occurredAt', width: 140, render: (v) => _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }, children: new Date(v).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }) }) },
                            { title: '', width: 80, align: 'right', render: () => _jsx(Button, { size: "small", type: "link", children: "\u8BE6\u60C5" }) },
                        ] })] })] }));
}

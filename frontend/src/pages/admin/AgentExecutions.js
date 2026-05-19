import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Table, Space, Button, Select, Input, DatePicker } from 'antd';
import { ExportOutlined, SearchOutlined } from '@ant-design/icons';
import { Surface, PageTitle, StatusPill, Metric } from '@/components/ui';
const { RangePicker } = DatePicker;
const executions = [
    { id: 'exec-9912', agent: '抗菌药物审查', version: '3.2', patient: '王某某 02-15', trigger: 'event', status: 'completed', duration: 2.8, tokensIn: 450, tokensOut: 320, occurredAt: '2026-05-19T09:32:00Z' },
    { id: 'exec-9911', agent: '药学查房', version: '3.2', patient: '李某某 03-08', trigger: 'cron', status: 'completed', duration: 14.2, tokensIn: 1240, tokensOut: 880, occurredAt: '2026-05-19T07:30:00Z' },
    { id: 'exec-9910', agent: '医嘱审核', version: '4.1', patient: '赵某某 01-22', trigger: 'event', status: 'completed', duration: 2.1, tokensIn: 380, tokensOut: 260, occurredAt: '2026-05-19T08:42:00Z' },
    { id: 'exec-9909', agent: '出院教育生成', version: '2.0', patient: '钱某某 04-05', trigger: 'event', status: 'suspended', duration: 0, tokensIn: 0, tokensOut: 0, occurredAt: '2026-05-19T08:00:00Z' },
    { id: 'exec-9908', agent: '抗菌药物审查', version: '3.2', patient: '孙某某 02-09', trigger: 'manual', status: 'failed', duration: 3.5, tokensIn: 420, tokensOut: 0, occurredAt: '2026-05-19T07:15:00Z' },
    { id: 'exec-9907', agent: '药学监护', version: '2.4', patient: '吴某某 03-15', trigger: 'cohort', status: 'completed', duration: 4.1, tokensIn: 560, tokensOut: 410, occurredAt: '2026-05-19T07:00:00Z' },
];
const statusConf = {
    completed: { tone: 'success', label: '完成' },
    running: { tone: 'info', label: '运行中' },
    suspended: { tone: 'warning', label: '挂起' },
    failed: { tone: 'danger', label: '失败' },
};
const triggerLabel = {
    event: '事件', cron: '定时', manual: '人工', cohort: '群组', retry: '重试',
};
export default function AgentExecutions() {
    return (_jsxs("div", { children: [_jsx(PageTitle, { eyebrow: "\u5BA1\u8BA1", title: "Agent \u6267\u884C\u5386\u53F2", description: "\u5168\u9662\u6240\u6709\u667A\u80FD\u4F53\u6267\u884C\u8BB0\u5F55 \u00B7 \u6309\u6708\u5206\u533A \u00B7 \u4FDD\u7559 90 \u5929\u70ED\u6570\u636E + 1 \u5E74\u51B7\u5F52\u6863", action: _jsx(Button, { icon: _jsx(ExportOutlined, {}), children: "\u5BFC\u51FA" }) }), _jsxs("div", { style: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }, children: [_jsx(Surface, { children: _jsx(Metric, { label: "\u4ECA\u65E5\u6267\u884C", value: executions.length, accent: "info" }) }), _jsx(Surface, { children: _jsx(Metric, { label: "\u672C\u6708", value: "12.4K" }) }), _jsx(Surface, { children: _jsx(Metric, { label: "\u6210\u529F\u7387", value: `${Math.round(executions.filter((e) => e.status === 'completed').length / executions.length * 100)}%`, accent: "success" }) }), _jsx(Surface, { children: _jsx(Metric, { label: "\u5E73\u5747\u8017\u65F6", value: "4.2s", sublabel: "P95: 12s" }) })] }), _jsxs(Surface, { padding: 0, children: [_jsxs("div", { style: { padding: '14px 20px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }, children: [_jsxs(Space, { wrap: true, children: [_jsx(Select, { defaultValue: "all", style: { width: 160 }, options: [{ value: 'all', label: '所有智能体' }, { value: 'antimicrobial', label: '抗菌药物审查' }] }), _jsx(Select, { defaultValue: "all", style: { width: 130 }, options: [{ value: 'all', label: '所有触发' }, { value: 'event', label: '事件' }, { value: 'cron', label: '定时' }] }), _jsx(Select, { defaultValue: "all", style: { width: 130 }, options: [{ value: 'all', label: '所有状态' }, { value: 'completed', label: '完成' }, { value: 'failed', label: '失败' }] }), _jsx(RangePicker, { showTime: true, placeholder: ['开始', '结束'] })] }), _jsx(Input, { prefix: _jsx(SearchOutlined, {}), placeholder: "exec-id / patient", style: { width: 200 } })] }), _jsx(Table, { dataSource: executions, rowKey: "id", size: "middle", pagination: { pageSize: 20 }, columns: [
                            { title: 'Exec ID', dataIndex: 'id', width: 130, render: (v) => _jsx("code", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#2563eb' }, children: v }) },
                            {
                                title: '智能体', width: 200,
                                render: (_, e) => (_jsxs("div", { children: [_jsx("strong", { style: { fontSize: 13 }, children: e.agent }), _jsxs("span", { style: { marginLeft: 6, fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#94a3b8' }, children: ["v", e.version] })] })),
                            },
                            { title: '患者', dataIndex: 'patient', width: 140 },
                            { title: '触发', dataIndex: 'trigger', width: 80, render: (t) => _jsx(StatusPill, { tone: "neutral", children: triggerLabel[t] }) },
                            { title: '状态', dataIndex: 'status', width: 90, render: (s) => _jsx(StatusPill, { tone: statusConf[s].tone, dot: true, children: statusConf[s].label }) },
                            { title: '耗时', dataIndex: 'duration', width: 80, render: (v) => _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 12 }, children: v > 0 ? `${v}s` : '—' }) },
                            {
                                title: 'Tokens', width: 140,
                                render: (_, e) => (_jsxs("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }, children: ["in ", _jsx("span", { style: { color: '#0f172a', fontWeight: 500 }, children: e.tokensIn }), " / out ", _jsx("span", { style: { color: '#0f172a', fontWeight: 500 }, children: e.tokensOut })] })),
                            },
                            {
                                title: '时间', width: 140,
                                render: (_, e) => _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }, children: new Date(e.occurredAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }) }),
                            },
                            {
                                title: '', width: 80, align: 'right',
                                render: () => _jsx(Button, { size: "small", type: "link", children: "\u8BE6\u60C5" }),
                            },
                        ] })] })] }));
}

import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Table, Space, Button, Progress } from 'antd';
import { PlusOutlined, PauseOutlined, ReloadOutlined } from '@ant-design/icons';
import { Surface, PageTitle, StatusPill, Metric } from '@/components/ui';
const jobs = [
    { id: 1, name: '心内科 2020-2024 历史病历', source: '协和-HIS-主库', total: 524300, done: 384521, failed: 142, status: 'running', startedAt: '2026-05-18T20:00:00Z', eta: '约 4 小时' },
    { id: 2, name: '近 12 个月 LIS 检验回灌', source: '协和-LIS-检验', total: 8230000, done: 8230000, failed: 0, status: 'completed', startedAt: '2026-05-15T22:00:00Z', eta: '—' },
    { id: 3, name: '2024 全年 ADR 上报记录', source: '协和-ADR系统', total: 2104, done: 0, failed: 0, status: 'pending', startedAt: '—', eta: '待启动' },
    { id: 4, name: '药库出入库 2023-2024', source: '协和-药库', total: 1240000, done: 312050, failed: 4280, status: 'paused', startedAt: '2026-05-17T08:00:00Z', eta: '已暂停' },
];
const statusConf = {
    running: { tone: 'info', label: '运行中' },
    completed: { tone: 'success', label: '已完成' },
    pending: { tone: 'neutral', label: '待启动' },
    paused: { tone: 'warning', label: '已暂停' },
    failed: { tone: 'danger', label: '失败' },
};
export default function DataImport() {
    return (_jsxs("div", { children: [_jsx(PageTitle, { eyebrow: "\u6570\u636E\u63A5\u5165", title: "\u5386\u53F2\u6570\u636E\u56DE\u704C", description: "\u5B58\u91CF\u75C5\u5386 / \u68C0\u9A8C / \u836F\u5E93\u6570\u636E\u6279\u91CF\u5BFC\u5165 \u00B7 \u4E0A\u7EBF\u7B2C\u4E00\u5929\u5C31\u6709\u6570\u636E", action: _jsx(Button, { type: "primary", icon: _jsx(PlusOutlined, {}), children: "\u65B0\u5EFA\u56DE\u704C\u4EFB\u52A1" }) }), _jsxs("div", { style: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }, children: [_jsx(Surface, { children: _jsx(Metric, { label: "\u603B\u4EFB\u52A1", value: jobs.length }) }), _jsx(Surface, { children: _jsx(Metric, { label: "\u8FDB\u884C\u4E2D", value: jobs.filter((j) => j.status === 'running').length, accent: "info" }) }), _jsx(Surface, { children: _jsx(Metric, { label: "\u7D2F\u8BA1\u56DE\u704C", value: `${(jobs.reduce((s, j) => s + j.done, 0) / 1e6).toFixed(1)}M`, accent: "success", sublabel: "\u6761" }) }), _jsx(Surface, { children: _jsx(Metric, { label: "\u5931\u8D25\u7387", value: "0.04%", accent: "success" }) })] }), _jsx(Surface, { padding: 0, children: _jsx(Table, { dataSource: jobs, rowKey: "id", size: "middle", pagination: false, columns: [
                        { title: '任务', dataIndex: 'name', render: (v) => _jsx("strong", { children: v }) },
                        { title: '数据源', dataIndex: 'source', width: 160, render: (v) => _jsx(StatusPill, { tone: "accent", children: v }) },
                        {
                            title: '进度', width: 280,
                            render: (_, j) => {
                                const pct = j.total > 0 ? (j.done / j.total) * 100 : 0;
                                return (_jsxs("div", { children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', marginBottom: 4, fontFamily: "'JetBrains Mono'", fontSize: 11 }, children: [_jsxs("span", { style: { color: '#0f172a', fontWeight: 500 }, children: [j.done.toLocaleString(), " / ", j.total.toLocaleString()] }), _jsxs("span", { style: { color: '#64748b' }, children: [pct.toFixed(1), "%"] })] }), _jsx(Progress, { percent: pct, size: "small", showInfo: false, status: j.status === 'paused' ? 'exception' : j.status === 'completed' ? 'success' : 'active', strokeColor: j.status === 'completed' ? '#15803d' : '#2563eb' })] }));
                            },
                        },
                        { title: '失败', dataIndex: 'failed', width: 90, render: (v) => v > 0 ? _jsx(StatusPill, { tone: "warning", children: _jsx("span", { style: { fontFamily: "'JetBrains Mono'" }, children: v }) }) : _jsx("span", { style: { color: '#cbd5e1' }, children: "\u2014" }) },
                        { title: '状态', dataIndex: 'status', width: 100, render: (s) => _jsx(StatusPill, { tone: statusConf[s].tone, dot: true, children: statusConf[s].label }) },
                        { title: 'ETA', dataIndex: 'eta', width: 120, render: (v) => _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }, children: v }) },
                        {
                            title: '', width: 140, align: 'right',
                            render: (_, j) => (_jsxs(Space, { size: 4, children: [j.status === 'running' && _jsx(Button, { size: "small", type: "text", icon: _jsx(PauseOutlined, {}) }), (j.status === 'paused' || j.status === 'pending') && _jsx(Button, { size: "small", type: "text", icon: _jsx(ReloadOutlined, {}) }), _jsx(Button, { size: "small", type: "link", children: "\u8BE6\u60C5" }), j.failed > 0 && _jsx(Button, { size: "small", type: "link", danger: true, children: "\u5931\u8D25\u8BB0\u5F55" })] })),
                        },
                    ] }) })] }));
}

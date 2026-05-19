import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Table, Space, Button, Progress } from 'antd';
import { PlusOutlined, EditOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { StatusPill, Surface, PageTitle, Metric } from '@/components/ui';
const mappings = [
    { id: 1, sourceName: '协和-HIS-主库', targetResource: 'patient', version: 12, status: 'active', coverage: 0.94, lastUpdated: '2026-05-18T08:30:00Z' },
    { id: 2, sourceName: '协和-HIS-主库', targetResource: 'encounter', version: 5, status: 'active', coverage: 0.98, lastUpdated: '2026-05-17T14:20:00Z' },
    { id: 3, sourceName: '协和-HIS-主库', targetResource: 'medication_request', version: 8, status: 'active', coverage: 0.91, lastUpdated: '2026-05-18T08:30:00Z' },
    { id: 4, sourceName: '协和-HIS-主库', targetResource: 'condition', version: 4, status: 'active', coverage: 0.96, lastUpdated: '2026-05-15T11:00:00Z' },
    { id: 5, sourceName: '协和-LIS-检验', targetResource: 'observation', version: 6, status: 'active', coverage: 0.93, lastUpdated: '2026-05-16T10:15:00Z' },
    { id: 6, sourceName: '协和-LIS-检验', targetResource: 'diagnostic_report', version: 2, status: 'draft', coverage: 0.78, lastUpdated: '2026-05-18T09:00:00Z' },
    { id: 7, sourceName: '协和-药库', targetResource: 'medication_administration', version: 1, status: 'draft', coverage: 0.62, lastUpdated: '2026-05-17T16:45:00Z' },
];
const resourceLabels = {
    patient: '患者', encounter: '就诊', condition: '诊断',
    medication_request: '医嘱', medication_administration: '给药执行',
    observation: '检验', diagnostic_report: '报告', allergy_intolerance: '过敏',
};
export default function MappingList() {
    const navigate = useNavigate();
    const avgCoverage = mappings.reduce((s, m) => s + m.coverage, 0) / mappings.length;
    return (_jsxs("div", { children: [_jsx(PageTitle, { eyebrow: "\u6570\u636E\u63A5\u5165", title: "Mapping \u914D\u7F6E", description: "\u5B57\u6BB5\u6620\u5C04 \u2014 \u4EA7\u54C1\u7684\u6838\u5FC3 IP\uFF0C\u51B3\u5B9A\u6BCF\u5BB6\u533B\u9662\u7684\u5B9E\u65BD\u6210\u672C", action: _jsx(Button, { type: "primary", icon: _jsx(PlusOutlined, {}), children: "\u65B0\u5EFA Mapping" }) }), _jsxs("div", { style: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }, children: [_jsx(Surface, { children: _jsx(Metric, { label: "\u603B\u6620\u5C04", value: mappings.length }) }), _jsx(Surface, { children: _jsx(Metric, { label: "\u5DF2\u53D1\u5E03", value: mappings.filter((m) => m.status === 'active').length, accent: "success" }) }), _jsx(Surface, { children: _jsx(Metric, { label: "\u8349\u7A3F", value: mappings.filter((m) => m.status === 'draft').length, accent: "warning" }) }), _jsx(Surface, { children: _jsx(Metric, { label: "\u5E73\u5747\u5B57\u6BB5\u547D\u4E2D\u7387", value: `${(avgCoverage * 100).toFixed(0)}%`, accent: "info" }) })] }), _jsx(Surface, { padding: 0, children: _jsx(Table, { dataSource: mappings, rowKey: "id", pagination: false, size: "middle", columns: [
                        { title: '数据源', dataIndex: 'sourceName', render: (v) => _jsx("strong", { children: v }) },
                        {
                            title: '目标资源', dataIndex: 'targetResource',
                            render: (v) => (_jsxs(Space, { size: 6, children: [_jsx(StatusPill, { tone: "accent", children: resourceLabels[v] ?? v }), _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#94a3b8' }, children: v })] })),
                        },
                        {
                            title: '版本', dataIndex: 'version', width: 70,
                            render: (v) => _jsxs("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 12, color: '#2563eb', fontWeight: 500 }, children: ["v", v] }),
                        },
                        {
                            title: '状态', dataIndex: 'status', width: 100,
                            render: (s) => _jsx(StatusPill, { tone: s === 'active' ? 'success' : 'warning', dot: true, children: s === 'active' ? '已发布' : '草稿' }),
                        },
                        {
                            title: '字段命中率', dataIndex: 'coverage', width: 220,
                            render: (v) => (_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 10 }, children: [_jsx(Progress, { percent: v * 100, size: "small", showInfo: false, style: { flex: 1, margin: 0 }, strokeColor: v > 0.9 ? '#2563eb' : v > 0.7 ? '#b45309' : '#b91c1c' }), _jsxs("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 12, fontWeight: 600, minWidth: 36, textAlign: 'right' }, children: [(v * 100).toFixed(0), "%"] })] })),
                        },
                        {
                            title: '最后更新', dataIndex: 'lastUpdated', width: 140,
                            render: (v) => _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }, children: new Date(v).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) }),
                        },
                        {
                            title: '', width: 180, align: 'right',
                            render: (_, r) => (_jsxs(Space, { size: 4, children: [_jsx(Button, { size: "small", type: "primary", icon: _jsx(EditOutlined, {}), onClick: () => navigate(`/admin/mappings/${r.id}`), children: "\u7F16\u8F91" }), _jsx(Button, { size: "small", children: "\u6D4B\u8BD5" }), _jsx(Button, { size: "small", children: "\u5386\u53F2" })] })),
                        },
                    ] }) })] }));
}

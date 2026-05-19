import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Table, Space, Button, Select, Input, DatePicker } from 'antd';
import { ExportOutlined, ReloadOutlined } from '@ant-design/icons';
import { auditLogs } from '@/mock';
import { StatusPill, Surface, PageTitle, Metric } from '@/components/ui';
const { RangePicker } = DatePicker;
export default function AuditLog() {
    return (_jsxs("div", { children: [_jsx(PageTitle, { eyebrow: "\u5BA1\u8BA1", title: "\u5BA1\u8BA1\u65E5\u5FD7", description: "\u6240\u6709\u64CD\u4F5C\u5168\u91CF\u7559\u5B58\uFF0C\u4FDD\u7559 5 \u5E74\uFF08\u7B49\u4FDD\u4E09\u7EA7 + \u533B\u7597\u5408\u89C4\u8981\u6C42\uFF09", action: _jsxs(Space, { children: [_jsx(Button, { icon: _jsx(ExportOutlined, {}), children: "\u5BFC\u51FA CSV" }), _jsx(Button, { icon: _jsx(ReloadOutlined, {}), children: "\u5237\u65B0" })] }) }), _jsxs("div", { style: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }, children: [_jsx(Surface, { children: _jsx(Metric, { label: "\u4ECA\u65E5\u64CD\u4F5C", value: auditLogs.length, accent: "info" }) }), _jsx(Surface, { children: _jsx(Metric, { label: "\u6210\u529F\u7387", value: "99.6%", accent: "success" }) }), _jsx(Surface, { children: _jsx(Metric, { label: "\u6D3B\u8DC3\u7528\u6237", value: new Set(auditLogs.map((l) => l.userName)).size }) }), _jsx(Surface, { children: _jsx(Metric, { label: "\u603B\u8BB0\u5F55", value: "2.3M", sublabel: "\u8FD1 12 \u4E2A\u6708" }) })] }), _jsxs(Surface, { padding: 0, children: [_jsx("div", { style: { padding: '14px 20px', borderBottom: '1px solid #e2e8f0' }, children: _jsxs(Space, { wrap: true, size: 12, children: [_jsx(Select, { defaultValue: "all", style: { width: 140 }, options: [{ value: 'all', label: '所有操作人' }, { value: 'system', label: '[系统]' }, { value: '12', label: '张药师' }] }), _jsx(Input, { placeholder: "\u641C\u7D22\u60A3\u8005", style: { width: 180 }, allowClear: true }), _jsx(Select, { defaultValue: "all", style: { width: 160 }, options: [{ value: 'all', label: '所有操作' }, { value: 'review', label: '审方决策' }, { value: 'execution', label: '智能体执行' }] }), _jsx(RangePicker, { showTime: true, placeholder: ['开始', '结束'] }), _jsx(Select, { defaultValue: "all", style: { width: 160 }, options: [{ value: 'all', label: '所有 Agent' }, { value: 'antimicrobial', label: '抗菌药物审查' }] })] }) }), _jsx(Table, { size: "middle", dataSource: auditLogs, rowKey: "id", pagination: { pageSize: 20 }, expandable: {
                            expandedRowRender: (record) => (_jsxs("div", { style: {
                                    background: '#fafaf9', padding: '14px 20px', margin: '4px 0',
                                    borderRadius: 6, border: '1px solid #f1f5f9',
                                }, children: [_jsx("div", { style: { fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#2563eb', marginBottom: 8 }, children: "\u8BE6\u60C5" }), _jsx("div", { style: { fontSize: 12, color: '#475569', lineHeight: 1.7, marginBottom: 10 }, children: record.detail || '—' }), _jsxs("div", { style: { display: 'flex', gap: 16, fontSize: 11, color: '#94a3b8', fontFamily: "'JetBrains Mono'" }, children: [_jsxs("span", { children: [_jsx("strong", { style: { color: '#475569' }, children: "trace_id:" }), " trace-", record.id, "-9c4f5a"] }), _jsxs("span", { children: [_jsx("strong", { style: { color: '#475569' }, children: "ip:" }), " 10.10.0.42"] }), _jsxs("span", { children: [_jsx("strong", { style: { color: '#475569' }, children: "ua:" }), " Chrome/120 macOS"] })] })] })),
                        }, columns: [
                            {
                                title: '时间', dataIndex: 'occurredAt', width: 160,
                                render: (v) => (_jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 12, color: '#475569' }, children: new Date(v).toLocaleString('zh-CN') })),
                            },
                            {
                                title: '操作人', dataIndex: 'userName', width: 110,
                                render: (v) => v === '[系统]' ? _jsx(StatusPill, { tone: "neutral", children: "\u7CFB\u7EDF" }) : _jsx("span", { style: { fontSize: 13 }, children: v }),
                            },
                            {
                                title: '患者', dataIndex: 'patientName', width: 130,
                                render: (v) => v ? _jsx(StatusPill, { tone: "info", children: v }) : _jsx("span", { style: { color: '#cbd5e1' }, children: "\u2014" }),
                            },
                            { title: '操作', dataIndex: 'action', render: (v) => _jsx("strong", { style: { fontSize: 13 }, children: v }) },
                            {
                                title: '资源', width: 240,
                                render: (_, r) => (_jsxs("code", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }, children: [r.resourceType, _jsx("span", { style: { color: '#2563eb' }, children: "#" }), r.resourceId] })),
                            },
                            {
                                title: '结果', dataIndex: 'result', width: 80,
                                render: (r) => _jsx(StatusPill, { tone: r === 'success' ? 'success' : 'danger', dot: true, children: r === 'success' ? '成功' : '失败' }),
                            },
                        ] })] })] }));
}

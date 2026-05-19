import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Card, Table, Tag, Space, Button, Select, Input, DatePicker, Typography } from 'antd';
import { ExportOutlined, ReloadOutlined } from '@ant-design/icons';
import { auditLogs } from '@/mock';
import { PageContainer } from '@/components/PageContainer';
const { Text } = Typography;
const { RangePicker } = DatePicker;
export default function AuditLog() {
    return (_jsx(PageContainer, { title: "\u5BA1\u8BA1\u65E5\u5FD7", subtitle: "\u6240\u6709\u64CD\u4F5C\u5168\u91CF\u7559\u5B58\uFF0C\u4FDD\u7559 5 \u5E74\uFF08\u7B49\u4FDD\u4E09\u7EA7\u8981\u6C42\uFF09", extra: _jsxs(Space, { children: [_jsx(Button, { icon: _jsx(ExportOutlined, {}), children: "\u5BFC\u51FA" }), _jsx(Button, { icon: _jsx(ReloadOutlined, {}), children: "\u5237\u65B0" })] }), children: _jsxs(Card, { children: [_jsxs(Space, { wrap: true, style: { marginBottom: 16 }, size: 12, children: [_jsx(Select, { defaultValue: "all", style: { width: 140 }, options: [
                                { value: 'all', label: '所有操作人' },
                                { value: 'system', label: '[系统]' },
                                { value: '12', label: '张药师' },
                            ] }), _jsx(Input, { placeholder: "\u641C\u7D22\u60A3\u8005", style: { width: 180 }, allowClear: true }), _jsx(Select, { defaultValue: "all", style: { width: 160 }, options: [
                                { value: 'all', label: '所有操作类型' },
                                { value: 'review', label: '审方决策' },
                                { value: 'execution', label: '智能体执行' },
                            ] }), _jsx(RangePicker, { showTime: true, placeholder: ['开始', '结束'] }), _jsx(Select, { defaultValue: "all", style: { width: 160 }, options: [
                                { value: 'all', label: '所有 Agent' },
                                { value: 'antimicrobial', label: '抗菌药物审查' },
                            ] })] }), _jsx(Table, { size: "middle", dataSource: auditLogs, rowKey: "id", pagination: { pageSize: 20 }, expandable: {
                        expandedRowRender: (record) => (_jsx(Card, { size: "small", style: { background: '#fafafa', margin: 0 }, children: _jsxs(Space, { direction: "vertical", size: 4, children: [_jsx(Text, { strong: true, children: "\u8BE6\u60C5:" }), _jsx(Text, { children: record.detail || '—' }), _jsxs("div", { style: { marginTop: 8, fontSize: 12, color: '#999' }, children: [_jsx("strong", { children: "traceId:" }), " trace-", record.id, "-9c4f5a \u00B7 ", _jsx("strong", { children: "IP:" }), " 10.10.0.42 \u00B7 ", _jsx("strong", { children: "UA:" }), " Chrome/120 macOS"] })] }) })),
                    }, columns: [
                        { title: '时间', dataIndex: 'occurredAt', width: 170, render: (v) => new Date(v).toLocaleString('zh-CN') },
                        {
                            title: '操作人', dataIndex: 'userName', width: 110,
                            render: (v) => v === '[系统]' ? _jsx(Tag, { children: "\u7CFB\u7EDF" }) : _jsx(Text, { children: v }),
                        },
                        {
                            title: '患者', dataIndex: 'patientName', width: 130,
                            render: (v) => v ? _jsx(Tag, { color: "blue", children: v }) : _jsx(Text, { type: "secondary", children: "\u2014" }),
                        },
                        { title: '操作', dataIndex: 'action', render: (v) => _jsx("strong", { children: v }) },
                        {
                            title: '资源', width: 200,
                            render: (_, r) => _jsx(Text, { type: "secondary", style: { fontSize: 12 }, children: _jsxs("code", { children: [r.resourceType, "#", r.resourceId] }) }),
                        },
                        {
                            title: '结果', dataIndex: 'result', width: 80,
                            render: (r) => _jsx(Tag, { color: r === 'success' ? 'success' : 'error', children: r === 'success' ? '✓ 成功' : '✗ 失败' }),
                        },
                    ] })] }) }));
}

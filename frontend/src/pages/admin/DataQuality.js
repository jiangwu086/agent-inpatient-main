import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Card, Row, Col, Statistic, Table, Tag, Progress, Typography, Space, Button } from 'antd';
import { ArrowUpOutlined, ArrowDownOutlined, ReloadOutlined } from '@ant-design/icons';
import { Line } from '@ant-design/charts';
import { dataQualitySummary } from '@/mock';
import { PageContainer } from '@/components/PageContainer';
const { Text } = Typography;
export default function DataQuality() {
    const trendData = Array.from({ length: 30 }, (_, i) => ({
        date: `5-${String(i + 1).padStart(2, '0')}`,
        coverage: 0.92 + Math.random() * 0.06 - (i === 11 ? 0.08 : 0),
    }));
    return (_jsxs(PageContainer, { title: "\u6570\u636E\u8D28\u91CF\u770B\u677F", extra: _jsx(Button, { icon: _jsx(ReloadOutlined, {}), children: "\u5237\u65B0" }), children: [_jsxs(Row, { gutter: 16, style: { marginBottom: 16 }, children: [_jsx(Col, { span: 6, children: _jsxs(Card, { children: [_jsx(Statistic, { title: "\u5B57\u6BB5\u8986\u76D6\u7387", value: dataQualitySummary.fieldCoverage.value * 100, precision: 1, suffix: "%", valueStyle: { color: '#52c41a' } }), _jsxs("div", { style: { fontSize: 12, color: '#999', marginTop: 4 }, children: [_jsx(ArrowUpOutlined, { style: { color: '#52c41a' } }), " ", (dataQualitySummary.fieldCoverage.trend * 100).toFixed(1), "% \u5468"] })] }) }), _jsx(Col, { span: 6, children: _jsxs(Card, { children: [_jsx(Statistic, { title: "\u5B57\u5178\u547D\u4E2D\u7387", value: dataQualitySummary.dictMatchRate.value * 100, precision: 1, suffix: "%", valueStyle: { color: '#fa8c16' } }), _jsxs("div", { style: { fontSize: 12, color: '#999', marginTop: 4 }, children: [_jsx(ArrowDownOutlined, { style: { color: '#f5222d' } }), " ", (Math.abs(dataQualitySummary.dictMatchRate.trend) * 100).toFixed(1), "% \u5468"] })] }) }), _jsx(Col, { span: 6, children: _jsxs(Card, { children: [_jsx(Statistic, { title: "\u89E3\u6790\u5931\u8D25\u7387", value: dataQualitySummary.parseFailureRate.value * 100, precision: 1, suffix: "%", valueStyle: { color: '#52c41a' } }), _jsxs("div", { style: { fontSize: 12, color: '#999', marginTop: 4 }, children: [_jsx(ArrowUpOutlined, { style: { color: '#fa8c16' } }), " ", (dataQualitySummary.parseFailureRate.trend * 100).toFixed(1), "% \u5468"] })] }) }), _jsx(Col, { span: 6, children: _jsx(Card, { children: _jsx(Statistic, { title: "Raw \u7559\u5B58", value: dataQualitySummary.rawStorageGb, suffix: "GB", precision: 1 }) }) })] }), _jsx(Card, { title: "\u6309\u6570\u636E\u6E90", style: { marginBottom: 16 }, children: _jsx(Table, { size: "middle", pagination: false, dataSource: dataQualitySummary.sources, rowKey: "code", columns: [
                        { title: '数据源', dataIndex: 'name', render: (v) => _jsx("strong", { children: v }) },
                        {
                            title: '覆盖率', dataIndex: 'coverage', width: 180,
                            render: (v) => _jsx(Progress, { percent: v * 100, size: "small", format: (p) => `${p?.toFixed(0)}%` }),
                        },
                        {
                            title: '命中率', dataIndex: 'matchRate', width: 180,
                            render: (v) => _jsx(Progress, { percent: v * 100, size: "small", status: v > 0.9 ? 'success' : 'active', format: (p) => `${p?.toFixed(0)}%` }),
                        },
                        {
                            title: '解析率', dataIndex: 'parseRate', width: 180,
                            render: (v) => _jsx(Progress, { percent: v * 100, size: "small", status: v > 0.95 ? 'success' : 'exception', format: (p) => `${p?.toFixed(0)}%` }),
                        },
                        { title: '今日量', dataIndex: 'todayCount', width: 120, render: (v) => v.toLocaleString() },
                        {
                            title: '状态', dataIndex: 'status', width: 100,
                            render: (s) => (_jsxs(Tag, { color: s === 'active' ? 'success' : s === 'paused' ? 'warning' : 'error', children: [s === 'active' ? '🟢' : s === 'paused' ? '🟡' : '🔴', ' ', s === 'active' ? '正常' : s === 'paused' ? '暂停' : '异常'] })),
                        },
                    ] }) }), _jsxs(Row, { gutter: 16, children: [_jsx(Col, { span: 14, children: _jsxs(Card, { title: "\u5B57\u6BB5\u547D\u4E2D\u7387\u8D8B\u52BF (\u8FD1 30 \u5929)", children: [_jsx(Line, { data: trendData, xField: "date", yField: "coverage", height: 260, smooth: true, color: "#1677ff", point: { size: 3 }, yAxis: {
                                        min: 0.85, max: 1.0,
                                        label: { formatter: (v) => `${(Number(v) * 100).toFixed(0)}%` },
                                    }, annotations: [{
                                            type: 'text', position: ['2026-5-12', 0.86],
                                            content: '5-12 HIS 升级\n新增 SEX_CODE 字段',
                                            style: { fill: '#f5222d', fontSize: 11 },
                                        }] }), _jsx(Text, { type: "secondary", style: { fontSize: 12 }, children: "\u6574\u4F53: 94.2% (\u57FA\u7EBF 95%) \u00B7 5-12 \u51FA\u73B0\u4E0B\u964D\uFF1AHIS \u5347\u7EA7\u65B0\u589E SEX_CODE \u5B57\u6BB5 \u00B7 5-15 \u4FEE\u590D\u540E\u6062\u590D" })] }) }), _jsx(Col, { span: 10, children: _jsx(Card, { title: "\u26A0\uFE0F \u95EE\u9898\u5B57\u6BB5 Top 10", children: _jsx(Space, { direction: "vertical", style: { width: '100%' }, size: 10, children: dataQualitySummary.topIssueFields.map((f) => (_jsxs("div", { style: { padding: 10, background: '#fafafa', borderRadius: 6, borderLeft: '3px solid #fa8c16' }, children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', marginBottom: 4 }, children: [_jsx("code", { style: { fontWeight: 600 }, children: f.field }), _jsxs(Tag, { color: f.value === 0 ? 'error' : 'warning', children: [(f.value * 100).toFixed(0), "%"] })] }), _jsx(Text, { type: "secondary", style: { fontSize: 12 }, children: f.reason }), _jsx("div", { style: { marginTop: 6 }, children: _jsx(Button, { size: "small", type: "link", style: { padding: 0 }, children: f.value === 0 ? '配置 →' : '优化 →' }) })] }, f.field))) }) }) })] })] }));
}

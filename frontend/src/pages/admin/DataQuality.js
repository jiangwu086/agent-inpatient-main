import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Table, Button } from 'antd';
import { ReloadOutlined, WarningOutlined } from '@ant-design/icons';
import { Line } from '@ant-design/charts';
import { dataQualitySummary } from '@/mock';
import { StatusPill, Surface, PageTitle, Metric } from '@/components/ui';
export default function DataQuality() {
    const trendData = Array.from({ length: 30 }, (_, i) => ({
        date: `5-${String(i + 1).padStart(2, '0')}`,
        coverage: 0.92 + Math.random() * 0.06 - (i === 11 ? 0.08 : 0),
    }));
    return (_jsxs("div", { children: [_jsx(PageTitle, { eyebrow: "\u6570\u636E\u63A5\u5165", title: "\u6570\u636E\u8D28\u91CF\u770B\u677F", description: "\u5B9E\u65F6\u76D1\u63A7\u6240\u6709\u6570\u636E\u6E90\u7684\u5B57\u6BB5\u8986\u76D6\u7387\u3001\u5B57\u5178\u547D\u4E2D\u7387\u3001\u89E3\u6790\u5931\u8D25\u7387", action: _jsx(Button, { icon: _jsx(ReloadOutlined, {}), children: "\u5237\u65B0" }) }), _jsxs("div", { style: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }, children: [_jsx(Surface, { children: _jsx(Metric, { label: "\u5B57\u6BB5\u8986\u76D6\u7387", value: `${(dataQualitySummary.fieldCoverage.value * 100).toFixed(1)}%`, trend: { value: `+${(dataQualitySummary.fieldCoverage.trend * 100).toFixed(1)}%`, direction: 'up', positive: true }, sublabel: "vs. \u4E0A\u5468", accent: "success" }) }), _jsx(Surface, { children: _jsx(Metric, { label: "\u5B57\u5178\u547D\u4E2D\u7387", value: `${(dataQualitySummary.dictMatchRate.value * 100).toFixed(1)}%`, trend: { value: `${(dataQualitySummary.dictMatchRate.trend * 100).toFixed(1)}%`, direction: 'down', positive: false }, sublabel: "vs. \u4E0A\u5468", accent: "warning" }) }), _jsx(Surface, { children: _jsx(Metric, { label: "\u89E3\u6790\u5931\u8D25\u7387", value: `${(dataQualitySummary.parseFailureRate.value * 100).toFixed(2)}%`, sublabel: "\u4ECA\u65E5", accent: "success" }) }), _jsx(Surface, { children: _jsx(Metric, { label: "Raw \u7559\u5B58", value: `${dataQualitySummary.rawStorageGb.toFixed(1)}`, sublabel: "GB \u00B7 30 \u5929\u70ED\u6570\u636E", accent: "info" }) })] }), _jsxs(Surface, { padding: 0, style: { marginBottom: 16 }, children: [_jsx("div", { style: { padding: '14px 20px', borderBottom: '1px solid #e2e8f0' }, children: _jsx("div", { style: { fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#2563eb' }, children: "\u6309\u6570\u636E\u6E90" }) }), _jsx(Table, { size: "middle", pagination: false, dataSource: dataQualitySummary.sources, rowKey: "code", columns: [
                            { title: '数据源', dataIndex: 'name', render: (v) => _jsx("strong", { children: v }) },
                            {
                                title: '覆盖率', dataIndex: 'coverage', width: 200,
                                render: (v) => _jsx(ProgressBar, { value: v, tone: v > 0.9 ? 'success' : v > 0 ? 'warning' : 'danger' }),
                            },
                            {
                                title: '命中率', dataIndex: 'matchRate', width: 200,
                                render: (v) => _jsx(ProgressBar, { value: v, tone: v > 0.9 ? 'success' : v > 0 ? 'warning' : 'danger' }),
                            },
                            {
                                title: '解析率', dataIndex: 'parseRate', width: 200,
                                render: (v) => _jsx(ProgressBar, { value: v, tone: v > 0.95 ? 'success' : v > 0 ? 'warning' : 'danger' }),
                            },
                            {
                                title: '今日量', dataIndex: 'todayCount', width: 110,
                                render: (v) => _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 12 }, children: v.toLocaleString() }),
                            },
                            {
                                title: '状态', dataIndex: 'status', width: 100,
                                render: (s) => _jsx(StatusPill, { tone: s === 'active' ? 'success' : s === 'paused' ? 'warning' : 'danger', dot: true, children: s === 'active' ? '正常' : s === 'paused' ? '暂停' : '异常' }),
                            },
                        ] })] }), _jsxs("div", { style: { display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: 16 }, children: [_jsxs(Surface, { children: [_jsxs("div", { style: { marginBottom: 14 }, children: [_jsx("div", { style: { fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#2563eb', marginBottom: 4 }, children: "\u5B57\u6BB5\u547D\u4E2D\u7387\u8D8B\u52BF" }), _jsx("div", { style: { fontSize: 12, color: '#64748b' }, children: "\u8FD1 30 \u5929 \u00B7 \u57FA\u7EBF 95%" })] }), _jsx(Line, { data: trendData, xField: "date", yField: "coverage", height: 240, smooth: true, color: "#2563eb", point: { size: 2.5 }, yAxis: {
                                    min: 0.84, max: 1.0,
                                    label: { formatter: (v) => `${(Number(v) * 100).toFixed(0)}%`, style: { fontSize: 10, fill: '#94a3b8' } },
                                }, xAxis: { label: { style: { fontSize: 10, fill: '#94a3b8' } } } }), _jsxs("div", { style: {
                                    marginTop: 10, padding: '8px 12px', background: '#fef2f2', borderLeft: '3px solid #b91c1c',
                                    borderRadius: '0 4px 4px 0', fontSize: 11, color: '#7f1d1d',
                                    display: 'flex', alignItems: 'center', gap: 8,
                                }, children: [_jsx(WarningOutlined, { style: { fontSize: 12 } }), _jsx("span", { children: "5-12 \u51FA\u73B0\u4E0B\u964D\uFF1AHIS \u5347\u7EA7\u65B0\u589E SEX_CODE \u5B57\u6BB5\uFF0C5-15 \u4FEE\u590D\u540E\u6062\u590D" })] })] }), _jsxs(Surface, { children: [_jsxs("div", { style: { marginBottom: 14 }, children: [_jsx("div", { style: { fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#b91c1c', marginBottom: 4 }, children: "\u95EE\u9898\u5B57\u6BB5 \u00B7 Top" }), _jsx("div", { style: { fontSize: 12, color: '#64748b' }, children: "\u8986\u76D6\u7387 < 80% \u6216\u5B57\u5178\u547D\u4E2D < 80%" })] }), _jsx("div", { style: { display: 'grid', gap: 8 }, children: dataQualitySummary.topIssueFields.map((f) => (_jsxs("div", { style: {
                                        padding: 10, background: '#fafaf9', borderRadius: 6,
                                        borderLeft: `3px solid ${f.value === 0 ? '#b91c1c' : '#b45309'}`,
                                    }, children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', marginBottom: 4 }, children: [_jsx("code", { style: { fontFamily: "'JetBrains Mono'", fontSize: 12, fontWeight: 600, color: '#0f172a' }, children: f.field }), _jsxs("span", { style: {
                                                        fontFamily: "'JetBrains Mono'", fontSize: 12, fontWeight: 600,
                                                        color: f.value === 0 ? '#b91c1c' : '#b45309',
                                                    }, children: [(f.value * 100).toFixed(0), "%"] })] }), _jsx("div", { style: { fontSize: 11, color: '#64748b', marginBottom: 4 }, children: f.reason }), _jsx(Button, { size: "small", type: "link", style: { padding: 0, height: 'auto', fontSize: 11 }, children: f.value === 0 ? '配置 →' : '优化 →' })] }, f.field))) })] })] })] }));
}
function ProgressBar({ value, tone }) {
    const colors = { success: '#2563eb', warning: '#b45309', danger: '#b91c1c' };
    return (_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 8 }, children: [_jsx("div", { style: { flex: 1, height: 4, background: '#f1f5f9', borderRadius: 2, overflow: 'hidden' }, children: _jsx("div", { style: { width: `${value * 100}%`, height: '100%', background: colors[tone], transition: 'width 400ms' } }) }), _jsxs("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#0f172a', minWidth: 36, textAlign: 'right' }, children: [(value * 100).toFixed(0), "%"] })] }));
}

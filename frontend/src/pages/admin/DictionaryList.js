import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Card, Row, Col, Table, Tag, Space, Button, Tabs, Input, Progress, Typography } from 'antd';
import { ThunderboltOutlined, ImportOutlined, PlusOutlined } from '@ant-design/icons';
import { dictionaryEntries } from '@/mock';
import { PageContainer } from '@/components/PageContainer';
const { Text } = Typography;
const dicts = [
    { code: 'drug', name: '药品字典', total: 1248, matched: 1156, label: '院内 medCode ↔ 国家药品本位码 ↔ ATC' },
    { code: 'icd10', name: 'ICD-10 诊断', total: 8234, matched: 8088, label: '院内 ↔ ICD-10 标准' },
    { code: 'dept', name: '科室字典', total: 87, matched: 87, label: '院内科室 ↔ 标准科室分类' },
    { code: 'loinc', name: '检验项目 LOINC', total: 562, matched: 521, label: '院内 LIS 码 ↔ LOINC' },
];
const statusConfig = {
    auto: { color: 'success', label: '✓ 自动' },
    human_confirmed: { color: 'blue', label: '👤 人工确认' },
    rejected: { color: 'error', label: '✗ 已拒绝' },
    unmatched: { color: 'warning', label: '⚠ 待匹配' },
};
export default function DictionaryList() {
    return (_jsxs(PageContainer, { title: "\u5B57\u5178\u5BF9\u9F50", subtitle: "\u5C06\u9662\u5185\u7F16\u7801\u5BF9\u9F50\u5230\u56FD\u5BB6\u6807\u51C6 (\u836F\u54C1\u672C\u4F4D\u7801 / ICD-10 / LOINC)", extra: _jsxs(Space, { children: [_jsx(Button, { icon: _jsx(ImportOutlined, {}), children: "Excel \u5BFC\u5165" }), _jsx(Button, { type: "primary", icon: _jsx(ThunderboltOutlined, {}), children: "LLM \u81EA\u52A8\u5339\u914D" })] }), children: [_jsx(Row, { gutter: 16, style: { marginBottom: 16 }, children: dicts.map((d) => (_jsx(Col, { span: 6, children: _jsxs(Card, { size: "small", hoverable: true, children: [_jsx("div", { style: { fontSize: 13, color: '#666', marginBottom: 4 }, children: d.label }), _jsx("div", { style: { fontWeight: 600, fontSize: 16 }, children: d.name }), _jsxs("div", { style: { marginTop: 8 }, children: [_jsx(Progress, { percent: Math.round((d.matched / d.total) * 100), size: "small", format: (p) => _jsxs("span", { style: { fontSize: 11 }, children: [p, "%"] }) }), _jsxs(Text, { type: "secondary", style: { fontSize: 11 }, children: [d.matched, " / ", d.total, " \u5DF2\u5BF9\u9F50"] })] })] }) }, d.code))) }), _jsxs(Card, { children: [_jsx(Tabs, { tabBarExtraContent: _jsxs(Space, { children: [_jsx(Input.Search, { placeholder: "\u641C\u7D22\u6E90\u7F16\u7801 / \u6807\u51C6\u7F16\u7801", style: { width: 280 } }), _jsx(Button, { icon: _jsx(PlusOutlined, {}), children: "\u65B0\u589E\u6761\u76EE" })] }), items: [
                            { key: 'drug', label: '药品字典 (1248)' },
                            { key: 'icd10', label: 'ICD-10 (8234)' },
                            { key: 'dept', label: '科室 (87)' },
                            { key: 'loinc', label: 'LOINC (562)' },
                        ] }), _jsx(Table, { size: "middle", dataSource: dictionaryEntries.filter((e) => e.dictCode === 'drug').concat(dictionaryEntries.filter((e) => e.dictCode !== 'drug')), rowKey: "id", pagination: { pageSize: 20 }, columns: [
                            { title: '院内编码', dataIndex: 'sourceCode', width: 120, render: (v) => _jsx("code", { children: v }) },
                            { title: '院内名称', dataIndex: 'sourceLabel' },
                            {
                                title: '标准编码', dataIndex: 'standardCode', width: 140,
                                render: (v) => v ? _jsx("code", { style: { color: '#52c41a' }, children: v }) : _jsx(Text, { type: "warning", children: "\u672A\u5BF9\u9F50" }),
                            },
                            { title: '标准名称', dataIndex: 'standardLabel', render: (v) => v ?? _jsx(Text, { type: "secondary", children: "\u2014" }) },
                            {
                                title: '置信度', dataIndex: 'confidence', width: 100,
                                render: (v) => v != null ? (_jsxs(Tag, { color: v > 0.9 ? 'success' : v > 0.7 ? 'warning' : 'error', children: [(v * 100).toFixed(0), "%"] })) : _jsx(Text, { type: "secondary", children: "\u2014" }),
                            },
                            {
                                title: '状态', dataIndex: 'matchStatus', width: 120,
                                render: (s) => _jsx(Tag, { color: statusConfig[s].color, children: statusConfig[s].label }),
                            },
                            {
                                title: '操作', width: 140,
                                render: (_, r) => (_jsxs(Space, { children: [_jsx(Button, { size: "small", type: "link", children: "\u786E\u8BA4" }), _jsx(Button, { size: "small", type: "link", children: "\u6539" }), r.matchStatus === 'unmatched' && _jsx(Button, { size: "small", type: "link", danger: true, children: "\u8DF3\u8FC7" })] })),
                            },
                        ] })] })] }));
}

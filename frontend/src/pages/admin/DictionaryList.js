import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Table, Space, Button, Tabs, Input } from 'antd';
import { ThunderboltOutlined, ImportOutlined, PlusOutlined } from '@ant-design/icons';
import { dictionaryEntries } from '@/mock';
import { StatusPill, Surface, PageTitle } from '@/components/ui';
const dicts = [
    { code: 'drug', name: '药品字典', total: 1248, matched: 1156, label: '院内 medCode ↔ 国家药品本位码 ↔ ATC' },
    { code: 'icd10', name: 'ICD-10 诊断', total: 8234, matched: 8088, label: '院内 ↔ ICD-10 标准' },
    { code: 'dept', name: '科室字典', total: 87, matched: 87, label: '院内科室 ↔ 标准科室分类' },
    { code: 'loinc', name: '检验项目 LOINC', total: 562, matched: 521, label: '院内 LIS 码 ↔ LOINC' },
];
const statusConf = {
    auto: { tone: 'success', label: '自动' },
    human_confirmed: { tone: 'info', label: '人工' },
    rejected: { tone: 'danger', label: '拒绝' },
    unmatched: { tone: 'warning', label: '待匹配' },
};
export default function DictionaryList() {
    return (_jsxs("div", { children: [_jsx(PageTitle, { eyebrow: "\u6570\u636E\u63A5\u5165", title: "\u5B57\u5178\u5BF9\u9F50", description: "\u5C06\u9662\u5185\u7F16\u7801\u5BF9\u9F50\u5230\u56FD\u5BB6\u6807\u51C6\uFF08\u836F\u54C1\u672C\u4F4D\u7801 / ICD-10 / LOINC / \u6807\u51C6\u79D1\u5BA4\uFF09", action: _jsxs(Space, { children: [_jsx(Button, { icon: _jsx(ImportOutlined, {}), children: "Excel \u5BFC\u5165" }), _jsx(Button, { type: "primary", icon: _jsx(ThunderboltOutlined, {}), children: "LLM \u81EA\u52A8\u5339\u914D" })] }) }), _jsx("div", { style: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }, children: dicts.map((d) => {
                    const pct = Math.round((d.matched / d.total) * 100);
                    return (_jsxs(Surface, { hoverable: true, children: [_jsx("div", { style: { fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#2563eb', marginBottom: 6 }, children: d.name }), _jsx("div", { style: { fontSize: 11, color: '#94a3b8', marginBottom: 14, lineHeight: 1.5 }, children: d.label }), _jsxs("div", { style: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 8 }, children: [_jsxs("div", { style: { fontFamily: "'JetBrains Mono'", fontSize: 22, fontWeight: 600, color: '#0f172a', letterSpacing: '-0.02em' }, children: [pct, "%"] }), _jsxs("div", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }, children: [d.matched.toLocaleString(), " / ", d.total.toLocaleString()] })] }), _jsx("div", { style: { height: 4, background: '#f1f5f9', borderRadius: 2, overflow: 'hidden' }, children: _jsx("div", { style: { width: `${pct}%`, height: '100%', background: '#2563eb', transition: 'width 600ms cubic-bezier(0.2,0.8,0.2,1)' } }) })] }, d.code));
                }) }), _jsxs(Surface, { padding: 0, children: [_jsx("div", { style: { padding: '8px 20px', borderBottom: '1px solid #e2e8f0' }, children: _jsx(Tabs, { defaultActiveKey: "drug", tabBarStyle: { margin: 0 }, tabBarExtraContent: _jsxs(Space, { children: [_jsx(Input.Search, { placeholder: "\u641C\u7D22\u6E90\u7F16\u7801 / \u6807\u51C6\u7F16\u7801", style: { width: 240 } }), _jsx(Button, { icon: _jsx(PlusOutlined, {}), size: "small", children: "\u65B0\u589E\u6761\u76EE" })] }), items: dicts.map((d) => ({
                                key: d.code,
                                label: (_jsxs(Space, { size: 6, children: [_jsx("span", { children: d.name }), _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#94a3b8' }, children: d.total })] })),
                            })) }) }), _jsx(Table, { size: "middle", dataSource: dictionaryEntries, rowKey: "id", pagination: { pageSize: 20 }, columns: [
                            {
                                title: '院内编码', dataIndex: 'sourceCode', width: 130,
                                render: (v) => _jsx("code", { style: { fontFamily: "'JetBrains Mono'", fontSize: 12, background: '#fef3c7', padding: '1px 6px', borderRadius: 3 }, children: v }),
                            },
                            { title: '院内名称', dataIndex: 'sourceLabel' },
                            {
                                title: '标准编码', dataIndex: 'standardCode', width: 140,
                                render: (v) => v
                                    ? _jsx("code", { style: { fontFamily: "'JetBrains Mono'", fontSize: 12, color: '#2563eb', background: '#dcfce7', padding: '1px 6px', borderRadius: 3 }, children: v })
                                    : _jsx(StatusPill, { tone: "warning", children: "\u672A\u5BF9\u9F50" }),
                            },
                            { title: '标准名称', dataIndex: 'standardLabel', render: (v) => v ?? _jsx("span", { style: { color: '#cbd5e1' }, children: "\u2014" }) },
                            {
                                title: '置信度', dataIndex: 'confidence', width: 90,
                                render: (v) => v != null ? (_jsxs(StatusPill, { tone: v > 0.9 ? 'success' : v > 0.7 ? 'warning' : 'danger', children: [(v * 100).toFixed(0), "%"] })) : _jsx("span", { style: { color: '#cbd5e1' }, children: "\u2014" }),
                            },
                            {
                                title: '状态', dataIndex: 'matchStatus', width: 100,
                                render: (s) => _jsx(StatusPill, { tone: statusConf[s].tone, dot: true, children: statusConf[s].label }),
                            },
                            {
                                title: '', width: 140, align: 'right',
                                render: (_, r) => (_jsxs(Space, { size: 4, children: [_jsx(Button, { size: "small", type: "link", children: "\u786E\u8BA4" }), _jsx(Button, { size: "small", type: "link", children: "\u6539" }), r.matchStatus === 'unmatched' && _jsx(Button, { size: "small", type: "link", danger: true, children: "\u8DF3\u8FC7" })] })),
                            },
                        ] })] })] }));
}

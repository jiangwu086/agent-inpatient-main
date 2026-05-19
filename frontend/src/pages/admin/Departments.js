import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Tree, Space, Button, Input } from 'antd';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { Surface, PageTitle, StatusPill, Metric, KeyValue, Section } from '@/components/ui';
import { useState } from 'react';
const treeData = [
    {
        title: '协和医院', key: '1', userCount: 152,
        children: [
            { title: '药学部', key: '10', userCount: 18, leaf: true },
            {
                title: '内科系统', key: '20', userCount: 42,
                children: [
                    { title: '心血管内科', key: '11', userCount: 12, leaf: true },
                    { title: '肾内科', key: '12', userCount: 8, leaf: true },
                    { title: '呼吸内科', key: '14', userCount: 10, leaf: true },
                    { title: '消化内科', key: '16', userCount: 9, leaf: true },
                    { title: '感染科', key: '15', userCount: 7, leaf: true },
                ],
            },
            {
                title: '重症与综合', key: '30', userCount: 28,
                children: [
                    { title: 'ICU', key: '13', userCount: 15, leaf: true },
                    { title: '急诊', key: '17', userCount: 13, leaf: true },
                ],
            },
        ],
    },
];
export default function Departments() {
    const [selected, setSelected] = useState({ title: '心血管内科', key: '11', userCount: 12, code: 'CARDIO', path: '/1/20/11/' });
    return (_jsxs("div", { children: [_jsx(PageTitle, { eyebrow: "\u7EC4\u7EC7", title: "\u79D1\u5BA4\u7BA1\u7406", description: "\u6811\u5F62\u79D1\u5BA4\u7ED3\u6784 \u00B7 \u7269\u5316\u8DEF\u5F84\u4F18\u5316\u67E5\u8BE2 \u00B7 \u4E0E HIS \u79D1\u5BA4\u5B57\u5178\u8054\u52A8", action: _jsx(Button, { type: "primary", icon: _jsx(PlusOutlined, {}), children: "\u65B0\u5EFA\u79D1\u5BA4" }) }), _jsxs("div", { style: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }, children: [_jsx(Surface, { children: _jsx(Metric, { label: "\u79D1\u5BA4\u603B\u6570", value: 11 }) }), _jsx(Surface, { children: _jsx(Metric, { label: "\u5C42\u7EA7\u6DF1\u5EA6", value: 3, accent: "info" }) }), _jsx(Surface, { children: _jsx(Metric, { label: "\u5B57\u5178\u547D\u4E2D\u7387", value: "100%", accent: "success" }) }), _jsx(Surface, { children: _jsx(Metric, { label: "\u672C\u6708\u65B0\u589E", value: 0, sublabel: "\u65E0\u53D8\u5316" }) })] }), _jsxs("div", { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }, children: [_jsxs(Surface, { children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }, children: [_jsx("div", { children: _jsx("div", { style: { fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#2563eb' }, children: "\u79D1\u5BA4\u6811" }) }), _jsx(Input, { prefix: _jsx(SearchOutlined, {}), placeholder: "\u641C\u7D22\u79D1\u5BA4", style: { width: 200 }, size: "small" })] }), _jsx(Tree, { defaultExpandAll: true, treeData: treeData, titleRender: (n) => (_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', minWidth: 280, padding: '2px 4px' }, children: [_jsx("span", { style: { fontSize: 13 }, children: n.title }), _jsxs(Space, { size: 6, children: [_jsxs("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#94a3b8' }, children: [n.userCount, " \u4EBA"] }), n.leaf && _jsx(StatusPill, { tone: "accent", children: "\u53F6\u5B50" })] })] })), onSelect: (_, info) => setSelected({ ...info.node, code: 'CARDIO', path: '/1/20/11/' }) })] }), _jsxs(Surface, { children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }, children: [_jsxs("div", { children: [_jsx("div", { style: { fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#2563eb' }, children: "\u79D1\u5BA4\u8BE6\u60C5" }), _jsx("h3", { style: { margin: '4px 0 0', fontSize: 16, fontWeight: 600, color: '#0f172a' }, children: selected.title })] }), _jsxs(Space, { children: [_jsx(Button, { size: "small", children: "\u7F16\u8F91" }), _jsx(Button, { size: "small", children: "\u79FB\u52A8" })] })] }), _jsxs(Section, { title: "\u57FA\u672C", children: [_jsx(KeyValue, { label: "ID", mono: true, children: selected.key }), _jsx(KeyValue, { label: "\u7F16\u7801", mono: true, children: selected.code ?? 'CARDIO' }), _jsx(KeyValue, { label: "\u540D\u79F0", children: selected.title }), _jsx(KeyValue, { label: "\u8DEF\u5F84", mono: true, children: selected.path ?? '/1/20/11/' }), _jsxs(KeyValue, { label: "\u4EBA\u5458", mono: true, children: [selected.userCount, " \u4EBA"] })] }), _jsxs(Section, { title: "HIS \u5B57\u5178\u5BF9\u9F50", children: [_jsx(KeyValue, { label: "HIS \u6E90\u7801", mono: true, children: "XY-DEPT-031" }), _jsx(KeyValue, { label: "\u5BF9\u9F50\u65B9\u5F0F", children: "\u4EBA\u5DE5\u786E\u8BA4" }), _jsx(KeyValue, { label: "\u6807\u51C6\u79D1\u5BA4", children: "\u5FC3\u8840\u7BA1\u5185\u79D1" })] }), _jsx(Section, { title: "\u6570\u636E\u6743\u9650", children: _jsxs("div", { style: { fontSize: 12, color: '#475569', lineHeight: 1.7 }, children: ["\u6240\u5C5E\u7528\u6237\u62E5\u6709 ", _jsx("strong", { children: "\u672C\u79D1\u5BA4" }), " \u60A3\u8005\u7684\u67E5\u770B\u6743\u9650\u3002", _jsx("br", {}), "\u4E3B\u4EFB\u836F\u5E08 / \u7BA1\u7406\u5458 \u53EF\u770B\u5168\u9662\u3002"] }) })] })] })] }));
}

import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Space, Button, Select } from 'antd';
import { PlusOutlined, ApartmentOutlined } from '@ant-design/icons';
import { useState } from 'react';
import { Surface, StatusPill } from '@/components/ui';
const groups = [
    { id: 30001, name: '抗菌药物全流程审查组', nodes: 5, status: 'active', invocations: 412, lastRun: '2026-05-19T09:30:00Z', desc: '审查 → 剂量调整 → TDM 模拟 → 输出建议' },
    { id: 30002, name: '出院全流程组', nodes: 4, status: 'active', invocations: 89, lastRun: '2026-05-19T07:00:00Z', desc: '用药重整 → 教育生成 → 推送 → 随访' },
    { id: 30003, name: '危急值响应组', nodes: 3, status: 'canary', invocations: 14, lastRun: '2026-05-19T08:45:00Z', desc: '检验异常 → ADR 评估 → 通知' },
];
const statusConf = {
    active: { tone: 'success', label: '已启用' },
    canary: { tone: 'info', label: '灰度' },
    draft: { tone: 'neutral', label: '草稿' },
};
export default function AgentGroups() {
    const [status, setStatus] = useState([]);
    const stCount = (s) => groups.filter((g) => g.status === s).length;
    const filtered = status.length > 0 ? groups.filter((g) => status.includes(g.status)) : groups;
    return (_jsxs("div", { children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 12, flexWrap: 'wrap' }, children: [_jsx(Space, { size: 6, wrap: true, children: _jsx(Select, { mode: "multiple", allowClear: true, placeholder: "\u72B6\u6001", value: status, onChange: setStatus, style: { minWidth: 200 }, maxTagCount: "responsive", options: [
                                { value: 'active', label: `已启用 (${stCount('active')})` },
                                { value: 'canary', label: `灰度 (${stCount('canary')})` },
                                { value: 'draft', label: `草稿 (${stCount('draft')})` },
                            ] }) }), _jsx(Space, { size: 8, children: _jsx(Button, { type: "primary", icon: _jsx(PlusOutlined, {}), children: "\u65B0\u5EFA\u7F16\u6392" }) })] }), _jsxs("div", { style: { marginBottom: 10, fontSize: 12, color: '#71717a' }, children: ["\u5171 ", _jsx("strong", { style: { color: '#09090b', fontFamily: "'JetBrains Mono'" }, children: groups.length }), " \u7EC4", _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), _jsxs("span", { style: { color: '#16a34a' }, children: [stCount('active'), " \u5DF2\u542F\u7528"] }), _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), _jsxs("span", { style: { color: '#2563eb' }, children: [stCount('canary'), " \u7070\u5EA6"] }), _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), "\u4ECA\u65E5\u6267\u884C ", _jsx("strong", { style: { color: '#09090b', fontFamily: "'JetBrains Mono'" }, children: "285" }), " \u6B21", _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), "\u5E73\u5747\u8017\u65F6 ", _jsx("strong", { style: { color: '#09090b', fontFamily: "'JetBrains Mono'" }, children: "38s" }), _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), "\u663E\u793A ", _jsx("strong", { style: { color: '#09090b', fontFamily: "'JetBrains Mono'" }, children: filtered.length }), " \u7EC4"] }), _jsxs("div", { style: { display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 16 }, children: [filtered.map((g) => (_jsxs(Surface, { hoverable: true, children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }, children: [_jsxs("div", { children: [_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }, children: [_jsx(ApartmentOutlined, { style: { color: '#2563eb', fontSize: 16 } }), _jsx("h3", { style: { margin: 0, fontSize: 15, fontWeight: 600, color: '#0f172a' }, children: g.name })] }), _jsx("div", { style: { fontSize: 12, color: '#64748b' }, children: g.desc })] }), _jsx(StatusPill, { tone: statusConf[g.status].tone, dot: true, children: statusConf[g.status].label })] }), _jsx("div", { style: {
                                    padding: 16, background: '#fafaf9', borderRadius: 6, border: '1px solid #f1f5f9',
                                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                }, children: Array.from({ length: g.nodes }).map((_, i) => (_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 6 }, children: [_jsx("div", { style: {
                                                width: 28, height: 28, borderRadius: 6,
                                                background: i === g.nodes - 1 ? '#dcfce7' : i === 0 ? '#dbeafe' : '#ffffff',
                                                border: '1px solid #e2e8f0',
                                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                fontFamily: "'JetBrains Mono'", fontSize: 11, fontWeight: 600,
                                                color: i === g.nodes - 1 ? '#15803d' : i === 0 ? '#1e40af' : '#0f172a',
                                            }, children: String.fromCharCode(65 + i) }), i < g.nodes - 1 && _jsx("span", { style: { color: '#cbd5e1', fontFamily: "'JetBrains Mono'" }, children: "\u2192" })] }, i))) }), _jsxs("div", { style: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginTop: 14, fontFamily: "'JetBrains Mono'" }, children: [_jsxs("div", { children: [_jsx("div", { style: { fontSize: 10, color: '#94a3b8', letterSpacing: '0.08em', textTransform: 'uppercase' }, children: "\u8282\u70B9" }), _jsx("div", { style: { fontSize: 15, fontWeight: 600 }, children: g.nodes })] }), _jsxs("div", { children: [_jsx("div", { style: { fontSize: 10, color: '#94a3b8', letterSpacing: '0.08em', textTransform: 'uppercase' }, children: "\u8C03\u7528 7d" }), _jsx("div", { style: { fontSize: 15, fontWeight: 600 }, children: g.invocations })] }), _jsxs("div", { children: [_jsx("div", { style: { fontSize: 10, color: '#94a3b8', letterSpacing: '0.08em', textTransform: 'uppercase' }, children: "\u6700\u8FD1" }), _jsx("div", { style: { fontSize: 12, color: '#0f172a' }, children: new Date(g.lastRun).toLocaleString('zh-CN', { hour: '2-digit', minute: '2-digit' }) })] })] }), _jsxs(Space, { style: { marginTop: 14 }, children: [_jsx(Button, { size: "small", type: "primary", children: "\u6253\u5F00\u7F16\u8F91\u5668" }), _jsx(Button, { size: "small", children: "\u6267\u884C\u5386\u53F2" }), _jsx(Button, { size: "small", children: "\u514B\u9686" })] })] }, g.id))), _jsxs(Surface, { hoverable: true, style: {
                            display: 'flex', flexDirection: 'column',
                            alignItems: 'center', justifyContent: 'center',
                            minHeight: 240, color: '#64748b',
                            border: '1.5px dashed #cbd5e1', background: '#fafaf9',
                        }, children: [_jsx(PlusOutlined, { style: { fontSize: 28, marginBottom: 12, color: '#94a3b8' } }), _jsx("div", { style: { fontSize: 14, fontWeight: 500 }, children: "\u65B0\u5EFA\u7F16\u6392" }), _jsx("div", { style: { fontSize: 11, color: '#94a3b8', marginTop: 4 }, children: "\u4F7F\u7528 ReactFlow \u53EF\u89C6\u5316\u62D6\u62FD" })] })] })] }));
}

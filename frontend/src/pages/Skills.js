import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Table, Space, Button, Select } from 'antd';
import { CloudDownloadOutlined, ApiOutlined } from '@ant-design/icons';
import { useState } from 'react';
import { Surface, StatusPill } from '@/components/ui';
const skills = [
    { id: 1, code: 'drug_interaction_check', name: '药物相互作用检查', mode: 'async', timeout: 300, status: 'active', invocations: 4521, avgDuration: 1.8 },
    { id: 2, code: 'dose_adjustment_egfr', name: '肾功能剂量调整', mode: 'sync', timeout: 30, status: 'active', invocations: 312, avgDuration: 0.4 },
    { id: 3, code: 'tdm_simulator', name: 'TDM 浓度模拟', mode: 'async', timeout: 600, status: 'active', invocations: 89, avgDuration: 4.2 },
    { id: 4, code: 'genetic_metabolism', name: '基因代谢预测', mode: 'async', timeout: 900, status: 'active', invocations: 42, avgDuration: 8.5 },
    { id: 5, code: 'cost_analysis', name: '用药经济性分析', mode: 'sync', timeout: 60, status: 'active', invocations: 124, avgDuration: 1.2 },
    { id: 6, code: 'icd_extractor', name: 'ICD-10 抽取', mode: 'sync', timeout: 30, status: 'inactive', invocations: 0, avgDuration: 0 },
];
export default function Skills() {
    const [status, setStatus] = useState([]);
    const [mode, setMode] = useState([]);
    const stCount = (s) => skills.filter((x) => x.status === s).length;
    const modeCount = (m) => skills.filter((x) => x.mode === m).length;
    const filtered = skills.filter((x) => {
        if (status.length > 0 && !status.includes(x.status))
            return false;
        if (mode.length > 0 && !mode.includes(x.mode))
            return false;
        return true;
    });
    return (_jsxs("div", { children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 12, flexWrap: 'wrap' }, children: [_jsxs(Space, { wrap: true, size: 6, children: [_jsx(Select, { mode: "multiple", allowClear: true, placeholder: "\u72B6\u6001", value: status, onChange: setStatus, style: { minWidth: 160 }, maxTagCount: "responsive", options: [
                                    { value: 'active', label: `可用 (${stCount('active')})` },
                                    { value: 'inactive', label: `停用 (${stCount('inactive')})` },
                                ] }), _jsx(Select, { mode: "multiple", allowClear: true, placeholder: "\u6A21\u5F0F", value: mode, onChange: setMode, style: { minWidth: 160 }, maxTagCount: "responsive", options: [
                                    { value: 'async', label: `异步回调 (${modeCount('async')})` },
                                    { value: 'sync', label: `同步 (${modeCount('sync')})` },
                                ] })] }), _jsx(Space, { size: 8, children: _jsx(Button, { type: "primary", icon: _jsx(CloudDownloadOutlined, {}), children: "\u4ECE Skill \u7CFB\u7EDF\u540C\u6B65" }) })] }), _jsxs("div", { style: { marginBottom: 10, fontSize: 12, color: '#71717a' }, children: ["\u5171 ", _jsx("strong", { style: { color: '#09090b', fontFamily: "'JetBrains Mono'" }, children: skills.length }), " Skill", _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), _jsxs("span", { style: { color: '#16a34a' }, children: [stCount('active'), " \u53EF\u7528"] }), _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), _jsxs("span", { style: { color: '#2563eb' }, children: [modeCount('async'), " \u5F02\u6B65"] }), _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), _jsxs("span", { style: { color: '#16a34a' }, children: [modeCount('sync'), " \u540C\u6B65"] }), _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), "2 \u5C0F\u65F6\u524D\u540C\u6B65", _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), "\u663E\u793A ", _jsx("strong", { style: { color: '#09090b', fontFamily: "'JetBrains Mono'" }, children: filtered.length }), " \u4E2A"] }), _jsx(Surface, { padding: 0, children: _jsx(Table, { dataSource: filtered, rowKey: "id", size: "middle", pagination: false, columns: [
                        {
                            title: 'Skill',
                            render: (_, s) => (_jsxs("div", { children: [_jsxs(Space, { children: [_jsx(ApiOutlined, { style: { color: '#2563eb' } }), _jsx("strong", { children: s.name })] }), _jsx("div", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#94a3b8', marginLeft: 22, marginTop: 2 }, children: s.code })] })),
                        },
                        { title: '调用模式', dataIndex: 'mode', width: 100, render: (m) => _jsx(StatusPill, { tone: m === 'async' ? 'info' : 'success', children: m === 'async' ? '异步回调' : '同步' }) },
                        { title: '超时', dataIndex: 'timeout', width: 80, render: (v) => _jsxs("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 12 }, children: [v, "s"] }) },
                        { title: '状态', dataIndex: 'status', width: 90, render: (s) => _jsx(StatusPill, { tone: s === 'active' ? 'success' : 'neutral', dot: true, children: s === 'active' ? '可用' : '停用' }) },
                        { title: '近 30 天调用', dataIndex: 'invocations', width: 120, render: (v) => _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 12 }, children: v.toLocaleString() }) },
                        { title: '平均耗时', dataIndex: 'avgDuration', width: 100, render: (v) => _jsxs("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 12 }, children: [v, "s"] }) },
                        {
                            title: '', width: 100, align: 'right',
                            render: () => _jsxs(Space, { size: 4, children: [_jsx(Button, { size: "small", type: "link", children: "\u6587\u6863" }), _jsx(Button, { size: "small", type: "link", children: "\u65E5\u5FD7" })] }),
                        },
                    ] }) })] }));
}

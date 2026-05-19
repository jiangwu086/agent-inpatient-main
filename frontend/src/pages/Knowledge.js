import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Table, Space, Button, Input, Select } from 'antd';
import { PlusOutlined, UploadOutlined, BookOutlined } from '@ant-design/icons';
import { useState } from 'react';
import { Surface, StatusPill } from '@/components/ui';
const bases = [
    { id: 1, name: '抗菌药物指南库', visibility: 'public', docs: 124, chunks: 4521, owner: '王主任药师', updated: '2026-05-15' },
    { id: 2, name: '院内抗感染规范', visibility: 'department', docs: 38, chunks: 1240, owner: '张药师', updated: '2026-05-12' },
    { id: 3, name: '心血管药物指南', visibility: 'public', docs: 87, chunks: 3120, owner: '王主任', updated: '2026-05-10' },
    { id: 4, name: 'TDM 浓度参考', visibility: 'department', docs: 24, chunks: 680, owner: '李药师', updated: '2026-04-28' },
    { id: 5, name: '中药药学评价', visibility: 'private', docs: 12, chunks: 245, owner: '陈药师', updated: '2026-04-20' },
];
const visConf = {
    public: { tone: 'success', label: '公开' },
    department: { tone: 'info', label: '科室' },
    private: { tone: 'neutral', label: '私有' },
};
export default function Knowledge() {
    const [vis, setVis] = useState([]);
    const [search, setSearch] = useState('');
    const visCount = (v) => bases.filter((b) => b.visibility === v).length;
    const filtered = bases.filter((b) => {
        if (vis.length > 0 && !vis.includes(b.visibility))
            return false;
        if (search && !b.name.toLowerCase().includes(search.toLowerCase()))
            return false;
        return true;
    });
    return (_jsxs("div", { children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 12, flexWrap: 'wrap' }, children: [_jsx(Space, { size: 6, wrap: true, children: _jsx(Select, { mode: "multiple", allowClear: true, placeholder: "\u53EF\u89C1\u6027", value: vis, onChange: setVis, style: { minWidth: 200 }, maxTagCount: "responsive", options: [
                                { value: 'public', label: `公开 (${visCount('public')})` },
                                { value: 'department', label: `科室 (${visCount('department')})` },
                                { value: 'private', label: `私有 (${visCount('private')})` },
                            ] }) }), _jsxs(Space, { size: 8, children: [_jsx(Input.Search, { placeholder: "\u641C\u7D22\u77E5\u8BC6\u5E93 / \u6587\u6863\u5185\u5BB9", value: search, onChange: (e) => setSearch(e.target.value), style: { width: 280 }, allowClear: true }), _jsx(Button, { icon: _jsx(UploadOutlined, {}), children: "\u4E0A\u4F20\u6587\u6863" }), _jsx(Button, { type: "primary", icon: _jsx(PlusOutlined, {}), children: "\u65B0\u5EFA\u77E5\u8BC6\u5E93" })] })] }), _jsxs("div", { style: { marginBottom: 10, fontSize: 12, color: '#71717a' }, children: ["\u5171 ", _jsx("strong", { style: { color: '#09090b', fontFamily: "'JetBrains Mono'" }, children: bases.length }), " \u5E93", _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), _jsx("strong", { style: { color: '#09090b', fontFamily: "'JetBrains Mono'" }, children: bases.reduce((s, b) => s + b.docs, 0) }), " \u6587\u6863", _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), _jsx("strong", { style: { color: '#09090b', fontFamily: "'JetBrains Mono'" }, children: bases.reduce((s, b) => s + b.chunks, 0).toLocaleString() }), " \u5207\u7247", _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), "bge-m3 (1024d)", _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), "\u663E\u793A ", _jsx("strong", { style: { color: '#09090b', fontFamily: "'JetBrains Mono'" }, children: filtered.length }), " \u5E93"] }), _jsx(Surface, { padding: 0, children: _jsx(Table, { dataSource: filtered, rowKey: "id", size: "middle", pagination: false, columns: [
                        {
                            title: '知识库',
                            render: (_, b) => (_jsxs(Space, { children: [_jsx(BookOutlined, { style: { color: '#2563eb' } }), _jsx("strong", { children: b.name })] })),
                        },
                        { title: '可见性', dataIndex: 'visibility', width: 100, render: (v) => _jsx(StatusPill, { tone: visConf[v].tone, dot: true, children: visConf[v].label }) },
                        { title: '文档', dataIndex: 'docs', width: 80, render: (v) => _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 12 }, children: v }) },
                        { title: '切片', dataIndex: 'chunks', width: 100, render: (v) => _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 12 }, children: v.toLocaleString() }) },
                        { title: '负责人', dataIndex: 'owner', width: 100 },
                        { title: '最近更新', dataIndex: 'updated', width: 110, render: (v) => _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#64748b' }, children: v }) },
                        {
                            title: '', width: 140, align: 'right',
                            render: () => _jsxs(Space, { size: 4, children: [_jsx(Button, { size: "small", type: "link", children: "\u67E5\u770B" }), _jsx(Button, { size: "small", type: "link", children: "\u4E0A\u4F20" })] }),
                        },
                    ] }) })] }));
}

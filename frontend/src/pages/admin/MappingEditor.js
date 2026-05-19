import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Table, Space, Button, Radio, Input } from 'antd';
import { ArrowLeftOutlined, PlayCircleOutlined, SaveOutlined, CodeOutlined } from '@ant-design/icons';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { StatusPill, Surface, KeyValue, Section } from '@/components/ui';
const sourceFields = [
    { name: 'PAT_ID', type: 'VARCHAR', sample: 'P000123', mapped: true, target: 'patient_id' },
    { name: 'PAT_NAME', type: 'VARCHAR', sample: '王某某', mapped: true, target: 'name' },
    { name: 'SEX_CD', type: 'CHAR(1)', sample: '1', mapped: true, target: 'gender' },
    { name: 'BIRTH_DATE', type: 'DATE', sample: '1958-03-21', mapped: true, target: 'birth_date' },
    { name: 'IDCARD_NO', type: 'VARCHAR', sample: '110****X', mapped: true, target: 'id_card_hash' },
    { name: 'DEPT_CODE', type: 'VARCHAR', sample: 'CARDIO', mapped: true, target: 'department' },
    { name: 'ADMIT_DATE', type: 'TIMESTAMP', sample: '2026-05-15', mapped: true, target: 'admit_date' },
    { name: 'ALLERGY_TEXT', type: 'CLOB', sample: '青霉素，磺胺...', mapped: true, target: 'allergies' },
    { name: 'HEIGHT', type: 'NUMERIC', sample: '172', mapped: false, target: null },
    { name: 'WEIGHT', type: 'NUMERIC', sample: '75', mapped: false, target: null },
];
const targetFields = [
    { name: 'patient_id', type: 'string', required: true, coverage: 1.0 },
    { name: 'name', type: 'string', required: true, coverage: 1.0 },
    { name: 'gender', type: 'enum', required: true, coverage: 0.98 },
    { name: 'birth_date', type: 'date', required: true, coverage: 1.0 },
    { name: 'age', type: 'int', required: false, coverage: 1.0, computed: true },
    { name: 'department', type: 'ref', required: true, coverage: 1.0 },
    { name: 'admit_date', type: 'datetime', required: false, coverage: 1.0 },
    { name: 'allergies', type: 'array', required: false, coverage: 0.42 },
    { name: 'height_cm', type: 'decimal', required: false, coverage: 0.0 },
    { name: 'weight_kg', type: 'decimal', required: false, coverage: 0.0 },
];
export default function MappingEditor() {
    const navigate = useNavigate();
    const [selected, setSelected] = useState('SEX_CD');
    const [viewMode, setViewMode] = useState('visual');
    return (_jsxs("div", { children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }, children: [_jsxs(Space, { children: [_jsx(Button, { type: "text", icon: _jsx(ArrowLeftOutlined, {}), onClick: () => navigate('/admin/mappings'), children: "\u8FD4\u56DE" }), _jsxs("div", { children: [_jsx("div", { style: { fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#2563eb' }, children: "Mapping \u7F16\u8F91\u5668" }), _jsxs("h2", { style: { margin: 0, fontSize: 18, fontWeight: 600, color: '#0f172a' }, children: ["\u534F\u548C-HIS-\u4E3B\u5E93 / Patient \u6620\u5C04 ", _jsx("span", { style: { fontFamily: "'JetBrains Mono'", color: '#94a3b8', fontWeight: 400, marginLeft: 6 }, children: "v12" })] })] }), _jsx(StatusPill, { tone: "warning", dot: true, children: "draft" })] }), _jsxs(Space, { children: [_jsxs(Radio.Group, { value: viewMode, onChange: (e) => setViewMode(e.target.value), buttonStyle: "solid", size: "small", children: [_jsx(Radio.Button, { value: "visual", children: "\u53EF\u89C6\u5316" }), _jsxs(Radio.Button, { value: "yaml", children: [_jsx(CodeOutlined, {}), " YAML"] })] }), _jsx(Button, { icon: _jsx(PlayCircleOutlined, {}), children: "\u6D4B\u8BD5" }), _jsx(Button, { type: "primary", icon: _jsx(SaveOutlined, {}), children: "\u4FDD\u5B58" })] })] }), _jsxs("div", { style: { display: 'grid', gridTemplateColumns: '1fr 60px 1fr', gap: 12, alignItems: 'stretch' }, children: [_jsxs(Surface, { padding: 0, children: [_jsxs("div", { style: { padding: '12px 16px', borderBottom: '1px solid #e2e8f0' }, children: [_jsx("div", { style: { fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#2563eb', marginBottom: 4 }, children: "\u6E90\u6570\u636E \u00B7 HIS" }), _jsx("div", { style: { fontFamily: "'JetBrains Mono'", fontSize: 12, color: '#64748b' }, children: "V_PATIENT_INFO" })] }), _jsx(Table, { size: "small", pagination: false, dataSource: sourceFields, rowKey: "name", style: { margin: 0 }, onRow: (r) => ({
                                    onClick: () => setSelected(r.name),
                                    style: { cursor: 'pointer', background: selected === r.name ? '#eff6ff' : '' },
                                }), columns: [
                                    { title: '字段', dataIndex: 'name', render: (v) => _jsx("code", { style: { fontFamily: "'JetBrains Mono'", fontSize: 12 }, children: v }) },
                                    { title: '类型', dataIndex: 'type', width: 80, render: (v) => _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#94a3b8' }, children: v }) },
                                    { title: '样例', dataIndex: 'sample', ellipsis: true, render: (v) => _jsx("span", { style: { fontSize: 12 }, children: v }) },
                                    {
                                        title: '', dataIndex: 'mapped', width: 110, align: 'right',
                                        render: (m, r) => m
                                            ? _jsxs(StatusPill, { tone: "success", children: ["\u2192 ", r.target] })
                                            : _jsx(StatusPill, { tone: "warning", children: "\u672A\u6620\u5C04" }),
                                    },
                                ] })] }), _jsx("div", { style: { display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 28, color: '#2563eb' }, children: "\u2192" }), _jsxs(Surface, { padding: 0, children: [_jsxs("div", { style: { padding: '12px 16px', borderBottom: '1px solid #e2e8f0' }, children: [_jsx("div", { style: { fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#2563eb', marginBottom: 4 }, children: "\u6807\u51C6\u6A21\u578B \u00B7 Patient" }), _jsx("div", { style: { fontFamily: "'JetBrains Mono'", fontSize: 12, color: '#64748b' }, children: "FHIR R4 \u00B7 WS445 \u6838\u5FC3\u96C6" })] }), _jsx(Table, { size: "small", pagination: false, dataSource: targetFields, rowKey: "name", columns: [
                                    {
                                        title: '字段', dataIndex: 'name',
                                        render: (v, r) => (_jsxs(Space, { size: 4, children: [_jsx("code", { style: { fontFamily: "'JetBrains Mono'", fontSize: 12 }, children: v }), r.computed && _jsx(StatusPill, { tone: "accent", children: "computed" })] })),
                                    },
                                    { title: '类型', dataIndex: 'type', width: 80, render: (v) => _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#94a3b8' }, children: v }) },
                                    { title: '必填', dataIndex: 'required', width: 50, render: (v) => v ? _jsx(StatusPill, { tone: "danger", children: "\u5FC5" }) : _jsx("span", { style: { color: '#cbd5e1' }, children: "\u2014" }) },
                                    {
                                        title: '命中率', dataIndex: 'coverage', width: 130,
                                        render: (v) => (_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 6 }, children: [_jsx("div", { style: { flex: 1, height: 4, background: '#f1f5f9', borderRadius: 2, overflow: 'hidden' }, children: _jsx("div", { style: {
                                                            width: `${v * 100}%`, height: '100%',
                                                            background: v === 0 ? '#b91c1c' : v < 0.5 ? '#b45309' : '#2563eb',
                                                            transition: 'width 400ms',
                                                        } }) }), _jsxs("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#0f172a', minWidth: 32, textAlign: 'right' }, children: [(v * 100).toFixed(0), "%"] })] })),
                                    },
                                ] })] })] }), _jsxs(Surface, { style: { marginTop: 16 }, children: [_jsxs("div", { style: { marginBottom: 16, display: 'flex', alignItems: 'center', gap: 10 }, children: [_jsx("span", { style: { fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#2563eb' }, children: "\u9009\u4E2D\u5B57\u6BB5" }), _jsx("code", { style: { background: '#fef3c7', padding: '2px 8px', borderRadius: 3, fontFamily: "'JetBrains Mono'", fontSize: 13 }, children: selected }), _jsx("span", { style: { color: '#2563eb' }, children: "\u2192" }), _jsx("code", { style: { background: '#dcfce7', padding: '2px 8px', borderRadius: 3, fontFamily: "'JetBrains Mono'", fontSize: 13 }, children: "gender" })] }), _jsx(Section, { title: "\u8F6C\u6362\u65B9\u5F0F", children: _jsxs(Radio.Group, { value: "value_map", style: { display: 'flex', gap: 16 }, children: [_jsx(Radio, { value: "direct", children: "\u76F4\u8FDE" }), _jsx(Radio, { value: "value_map", children: "\u503C\u6620\u5C04" }), _jsx(Radio, { value: "expression", children: "\u8868\u8FBE\u5F0F" }), _jsx(Radio, { value: "dictionary", children: "\u5B57\u5178\u5F15\u7528" }), _jsx(Radio, { value: "llm_extract", children: "LLM \u62BD\u53D6" })] }) }), _jsx(Section, { title: "\u503C\u6620\u5C04\u89C4\u5219", children: _jsx("div", { style: { background: '#fafaf9', padding: 14, borderRadius: 6, border: '1px solid #f1f5f9' }, children: _jsxs(Space, { direction: "vertical", size: 6, children: [[
                                        { from: '1', to: 'male' },
                                        { from: '2', to: 'female' },
                                    ].map((r) => (_jsxs(Space, { children: [_jsx(Input, { value: r.from, style: { width: 80, fontFamily: "'JetBrains Mono'" }, readOnly: true }), _jsx("span", { style: { color: '#2563eb' }, children: "\u2192" }), _jsx(Input, { value: r.to, style: { width: 120, fontFamily: "'JetBrains Mono'" }, readOnly: true })] }, r.from))), _jsxs(Space, { children: [_jsx(StatusPill, { tone: "neutral", children: "\u5176\u4ED6" }), _jsx("span", { style: { color: '#2563eb' }, children: "\u2192" }), _jsx(Input, { value: "unknown", style: { width: 120, fontFamily: "'JetBrains Mono'" }, readOnly: true })] }), _jsx(Button, { size: "small", type: "link", style: { padding: 0 }, children: "+ \u6DFB\u52A0\u89C4\u5219" })] }) }) }), _jsx(Section, { title: "\u9009\u9879", children: _jsxs("div", { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, maxWidth: 480 }, children: [_jsx(KeyValue, { label: "\u9ED8\u8BA4\u503C", mono: true, children: "unknown" }), _jsx(KeyValue, { label: "\u5FC5\u586B", children: "\u662F" })] }) })] })] }));
}

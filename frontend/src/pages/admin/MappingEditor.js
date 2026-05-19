import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { Card, Row, Col, Table, Tag, Space, Button, Radio, Typography, Progress, Input } from 'antd';
import { ArrowLeftOutlined, PlayCircleOutlined, SaveOutlined, CodeOutlined } from '@ant-design/icons';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
const { Text } = Typography;
const sourceFields = [
    { name: 'PAT_ID', type: 'VARCHAR', sample: 'P000123', mapped: true, target: 'patient_id' },
    { name: 'PAT_NAME', type: 'VARCHAR', sample: '王某某', mapped: true, target: 'name' },
    { name: 'SEX_CD', type: 'CHAR(1)', sample: '1', mapped: true, target: 'gender' },
    { name: 'BIRTH_DATE', type: 'DATE', sample: '1958-03-21', mapped: true, target: 'birth_date' },
    { name: 'IDCARD_NO', type: 'VARCHAR', sample: '110****X', mapped: true, target: 'id_card_hash' },
    { name: 'DEPT_CODE', type: 'VARCHAR', sample: 'CARDIO', mapped: true, target: 'department' },
    { name: 'ADMIT_DATE', type: 'TIMESTAMP', sample: '2026-05-15 10:30', mapped: true, target: 'admit_date' },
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
    return (_jsxs("div", { children: [_jsx(Card, { style: { marginBottom: 16 }, bodyStyle: { padding: '10px 16px' }, children: _jsxs(Space, { style: { width: '100%', justifyContent: 'space-between' }, children: [_jsxs(Space, { children: [_jsx(Button, { icon: _jsx(ArrowLeftOutlined, {}), onClick: () => navigate('/admin/mappings'), children: "Mapping \u5217\u8868" }), _jsx(Text, { strong: true, children: "\u534F\u548C-HIS-\u4E3B\u5E93 / Patient \u6620\u5C04 (v12)" }), _jsx(Tag, { color: "processing", children: "draft" })] }), _jsxs(Space, { children: [_jsxs(Radio.Group, { value: viewMode, onChange: (e) => setViewMode(e.target.value), buttonStyle: "solid", size: "small", children: [_jsx(Radio.Button, { value: "visual", children: "\u53EF\u89C6\u5316" }), _jsxs(Radio.Button, { value: "yaml", children: [_jsx(CodeOutlined, {}), " YAML \u6E90\u7801"] })] }), _jsx(Button, { icon: _jsx(PlayCircleOutlined, {}), children: "\u6D4B\u8BD5" }), _jsx(Button, { type: "primary", icon: _jsx(SaveOutlined, {}), children: "\u4FDD\u5B58" })] })] }) }), _jsxs(Row, { gutter: 16, children: [_jsx(Col, { span: 10, children: _jsx(Card, { title: "\uD83D\uDCE5 \u6E90\u6570\u636E (HIS)", extra: _jsx(Tag, { children: "V_PATIENT_INFO" }), children: _jsx(Table, { size: "small", pagination: false, dataSource: sourceFields, rowKey: "name", onRow: (r) => ({ onClick: () => setSelected(r.name), style: { cursor: 'pointer', background: selected === r.name ? '#e6f4ff' : '' } }), columns: [
                                    { title: '字段', dataIndex: 'name', render: (v, r) => _jsx("code", { children: v }) },
                                    { title: '类型', dataIndex: 'type', render: (v) => _jsx(Text, { type: "secondary", style: { fontSize: 11 }, children: v }) },
                                    { title: '样例', dataIndex: 'sample', ellipsis: true },
                                    {
                                        title: '映射', width: 80, dataIndex: 'mapped',
                                        render: (m, r) => m ? _jsxs(Tag, { color: "success", style: { fontSize: 10 }, children: ["\u2192 ", r.target] }) : _jsx(Tag, { color: "warning", style: { fontSize: 10 }, children: "\u672A\u6620\u5C04" }),
                                    },
                                ] }) }) }), _jsx(Col, { span: 4, style: { textAlign: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center' }, children: _jsx("div", { style: { fontSize: 32, color: '#1677ff' }, children: "\u2192" }) }), _jsx(Col, { span: 10, children: _jsx(Card, { title: "\uD83D\uDCE4 \u6807\u51C6\u6A21\u578B (Patient)", extra: _jsx(Tag, { color: "blue", children: "FHIR R4 \u5B50\u96C6" }), children: _jsx(Table, { size: "small", pagination: false, dataSource: targetFields, rowKey: "name", columns: [
                                    { title: '字段', dataIndex: 'name', render: (v, r) => _jsxs("code", { children: [v, r.computed && _jsx(Tag, { color: "purple", style: { marginLeft: 6, fontSize: 10 }, children: "computed" })] }) },
                                    { title: '类型', dataIndex: 'type', render: (v) => _jsx(Text, { type: "secondary", style: { fontSize: 11 }, children: v }) },
                                    { title: '必填', dataIndex: 'required', width: 60, render: (v) => v ? _jsx(Tag, { color: "red", style: { fontSize: 10 }, children: "\u2713" }) : _jsx(Text, { type: "secondary", children: "\u2014" }) },
                                    {
                                        title: '命中率', dataIndex: 'coverage', width: 130,
                                        render: (v) => (_jsx(Progress, { percent: v * 100, size: "small", status: v === 1 ? 'success' : v === 0 ? 'exception' : 'active', format: (p) => _jsxs("span", { style: { fontSize: 10 }, children: [p?.toFixed(0), "%"] }) })),
                                    },
                                ] }) }) })] }), _jsx(Card, { title: _jsxs(_Fragment, { children: ["\u9009\u4E2D\u5B57\u6BB5: ", _jsx("code", { style: { background: '#fff1b8', padding: '2px 6px' }, children: selected }), " \u2192 ", _jsx("code", { style: { background: '#d9f7be', padding: '2px 6px' }, children: "gender" })] }), style: { marginTop: 16 }, children: _jsxs(Space, { direction: "vertical", size: 16, style: { width: '100%' }, children: [_jsxs("div", { children: [_jsx(Text, { strong: true, children: "\u8F6C\u6362\u65B9\u5F0F:" }), _jsxs(Radio.Group, { value: "value_map", style: { marginLeft: 12 }, children: [_jsx(Radio, { value: "direct", children: "\u76F4\u8FDE" }), _jsx(Radio, { value: "value_map", children: "\u503C\u6620\u5C04" }), _jsx(Radio, { value: "expression", children: "\u8868\u8FBE\u5F0F" }), _jsx(Radio, { value: "dictionary", children: "\u5B57\u5178\u5F15\u7528" }), _jsx(Radio, { value: "llm_extract", children: "LLM \u62BD\u53D6" })] })] }), _jsxs("div", { children: [_jsx(Text, { strong: true, children: "\u503C\u6620\u5C04\u89C4\u5219:" }), _jsx("div", { style: { marginTop: 8, padding: 12, background: '#fafafa', borderRadius: 6 }, children: _jsxs(Space, { direction: "vertical", size: 6, children: [_jsxs(Space, { children: [_jsx(Input, { value: "1", style: { width: 80 }, readOnly: true }), _jsx("span", { children: "\u2192" }), _jsx(Input, { value: "male", style: { width: 120 }, readOnly: true })] }), _jsxs(Space, { children: [_jsx(Input, { value: "2", style: { width: 80 }, readOnly: true }), _jsx("span", { children: "\u2192" }), _jsx(Input, { value: "female", style: { width: 120 }, readOnly: true })] }), _jsxs(Space, { children: [_jsx(Tag, { children: "\u5176\u4ED6" }), _jsx("span", { children: "\u2192" }), _jsx(Input, { value: "unknown", style: { width: 120 }, readOnly: true })] }), _jsx(Button, { size: "small", type: "link", style: { padding: 0 }, children: "+ \u6DFB\u52A0\u89C4\u5219" })] }) })] }), _jsxs(Space, { children: [_jsx(Text, { strong: true, children: "\u9ED8\u8BA4\u503C:" }), _jsx(Input, { value: "unknown", style: { width: 160 }, readOnly: true }), _jsx("span", { style: { marginLeft: 12 }, children: "\u5FC5\u586B:" }), _jsx(Tag, { color: "red", children: "\u662F" })] })] }) }), _jsx(Card, { title: "\uD83D\uDCCA \u5B57\u6BB5\u547D\u4E2D\u7387\u6982\u89C8", style: { marginTop: 16 }, children: _jsx(Space, { direction: "vertical", style: { width: '100%' }, size: 6, children: targetFields.map((f) => (_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 12 }, children: [_jsx("code", { style: { width: 140, fontSize: 12 }, children: f.name }), _jsx(Progress, { percent: f.coverage * 100, size: "small", style: { flex: 1 }, status: f.coverage === 0 ? 'exception' : 'success' }), _jsx("span", { style: { width: 80, fontSize: 12, color: f.coverage === 0 ? '#f5222d' : '#999' }, children: f.coverage === 0 ? '⚠️ 未映射' : f.coverage < 0.5 ? '⚠️ 待提升' : '✓ 良好' })] }, f.name))) }) })] }));
}

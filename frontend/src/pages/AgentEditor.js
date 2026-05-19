import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Tabs, Form, Input, Select, Slider, Checkbox, InputNumber, Space, Button } from 'antd';
import { ArrowLeftOutlined, SaveOutlined, ExperimentOutlined, RocketOutlined, RollbackOutlined } from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { agents } from '@/mock';
import { stageInfo } from '@/mock/agents';
import { Surface, PageTitle, StatusPill, Section, KeyValue } from '@/components/ui';
const { TextArea } = Input;
const versions = [
    { v: 3.2, date: '2026-05-15', author: '张药师', note: '加入剂量公式', current: true },
    { v: 3.1, date: '2026-04-22', author: '王主任', note: '增加 LOINC 字典引用' },
    { v: 3.0, date: '2026-03-10', author: '张药师', note: '完整重写，引入 RAG' },
    { v: 2.4, date: '2026-01-30', author: '王主任', note: '小调整' },
];
export default function AgentEditor() {
    const { id } = useParams();
    const navigate = useNavigate();
    const agent = agents.find((a) => String(a.id) === id) ?? agents[0];
    return (_jsxs("div", { children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }, children: [_jsx(Space, { children: _jsx(Button, { type: "text", icon: _jsx(ArrowLeftOutlined, {}), onClick: () => navigate('/agents'), children: "\u667A\u80FD\u4F53\u5217\u8868" }) }), _jsxs(Space, { children: [_jsx(Button, { icon: _jsx(ExperimentOutlined, {}), children: "\u6D4B\u8BD5" }), _jsx(Button, { icon: _jsx(SaveOutlined, {}), children: "\u4FDD\u5B58\u8349\u7A3F" }), _jsx(Button, { type: "primary", icon: _jsx(RocketOutlined, {}), children: "\u53D1\u5E03" })] })] }), _jsx(PageTitle, { eyebrow: agent.category, title: agent.name, description: agent.description, action: _jsxs(Space, { size: 6, children: [_jsxs(StatusPill, { tone: "info", children: ["v", agent.currentVersion] }), agent.stages.map((s) => _jsx(StatusPill, { tone: "accent", children: stageInfo[s].label }, s))] }) }), _jsxs("div", { style: { display: 'grid', gridTemplateColumns: '1fr 320px', gap: 16 }, children: [_jsx(Surface, { padding: 0, children: _jsx(Tabs, { defaultActiveKey: "basic", tabBarStyle: { padding: '0 20px', margin: 0 }, items: [
                                {
                                    key: 'basic', label: '基础信息',
                                    children: (_jsx("div", { style: { padding: '0 20px 20px' }, children: _jsxs(Form, { layout: "vertical", initialValues: {
                                                name: agent.name, category: agent.category, description: agent.description,
                                                triggerTypes: agent.triggerTypes, triggerEvent: agent.triggerEvent ?? '', stages: agent.stages,
                                                depts: ['cardio', 'icu', 'pulmonary'], highRisk: true,
                                            }, children: [_jsx(Form.Item, { label: _jsx(L, { children: "\u540D\u79F0" }), name: "name", children: _jsx(Input, {}) }), _jsx(Form.Item, { label: _jsx(L, { children: "\u5206\u7C7B" }), name: "category", children: _jsx(Select, { options: ['临床药学核心', '处方医嘱点评', '用药安全ADR', '用药教育', 'PIVAS营养', '药事管控'].map((v) => ({ value: v, label: v })) }) }), _jsx(Form.Item, { label: _jsx(L, { children: "\u63CF\u8FF0" }), name: "description", children: _jsx(TextArea, { rows: 2 }) }), _jsx(Form.Item, { label: _jsx(L, { children: "\u6240\u5C5E\u9636\u6BB5" }), name: "stages", children: _jsx(Select, { mode: "multiple", options: Object.entries(stageInfo).map(([k, v]) => ({ value: k, label: v.label })) }) }), _jsxs("div", { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }, children: [_jsx(Form.Item, { label: _jsx(L, { children: "\u89E6\u53D1\u65B9\u5F0F" }), name: "triggerTypes", children: _jsx(Select, { mode: "multiple", options: [
                                                                    { value: 'event', label: '事件触发' },
                                                                    { value: 'cohort', label: '群组批量' },
                                                                    { value: 'cron', label: '定时任务' },
                                                                    { value: 'manual', label: '人工触发' },
                                                                ] }) }), _jsx(Form.Item, { label: _jsx(L, { children: "\u89E6\u53D1\u4E8B\u4EF6" }), name: "triggerEvent", children: _jsx(Select, { options: [
                                                                    { value: 'medication_order_created', label: 'medication_order_created' },
                                                                    { value: 'observation_critical_value', label: 'observation_critical_value' },
                                                                    { value: 'encounter_discharge_planned', label: 'encounter_discharge_planned' },
                                                                ] }) })] }), _jsx(Form.Item, { label: _jsx(L, { children: "\u9002\u7528\u79D1\u5BA4\uFF08\u7A7A = \u5168\u9662\uFF09" }), name: "depts", children: _jsx(Select, { mode: "multiple", options: [
                                                            { value: 'cardio', label: '心血管内科' },
                                                            { value: 'icu', label: 'ICU' },
                                                            { value: 'pulmonary', label: '呼吸科' },
                                                            { value: 'oncology', label: '肿瘤科' },
                                                        ] }) }), _jsx(Form.Item, { name: "highRisk", valuePropName: "checked", children: _jsx(Checkbox, { children: "\u9AD8\u98CE\u9669\u667A\u80FD\u4F53\uFF08\u8F93\u51FA\u9700\u836F\u5E08\u4E8C\u6B21\u786E\u8BA4\u624D\u843D\u5730\uFF09" }) })] }) })),
                                },
                                {
                                    key: 'prompt', label: 'Prompt',
                                    children: (_jsx("div", { style: { padding: '0 20px 20px' }, children: _jsxs(Form, { layout: "vertical", children: [_jsx(Form.Item, { label: _jsx(L, { children: "\u7CFB\u7EDF Prompt" }), children: _jsx(TextArea, { rows: 14, defaultValue: `你是一名经验丰富的临床药师，专攻抗菌药物合理使用。请根据以下患者信息审查医嘱合理性。

患者档案:
  姓名: {{patient.name}}
  年龄: {{patient.age}}
  性别: {{patient.gender}}
  过敏史: {{patient.allergies}}
  eGFR: {{observation.egfr.latest}}

本次医嘱:
  {{medication_order.drug_name}} {{medication_order.dosage}} {{medication_order.frequency}}

请按以下 JSON Schema 输出审查意见: {{output_schema}}`, style: { fontFamily: "'JetBrains Mono'", fontSize: 12 } }) }), _jsx(Form.Item, { label: _jsx(L, { children: "\u6A21\u578B\u53C2\u6570" }), children: _jsxs("div", { style: { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16 }, children: [_jsx(Select, { defaultValue: "Qwen2.5-32B", options: [
                                                                    { value: 'Qwen2.5-32B', label: 'Qwen2.5-32B-Instruct' },
                                                                    { value: 'Qwen2.5-72B', label: 'Qwen2.5-72B-Instruct' },
                                                                ] }), _jsxs("div", { children: [_jsx("span", { style: { fontSize: 11, color: '#94a3b8' }, children: "Temperature" }), _jsx(Slider, { defaultValue: 0.2, max: 1, step: 0.1 })] }), _jsxs("div", { children: [_jsx("span", { style: { fontSize: 11, color: '#94a3b8' }, children: "Max tokens" }), _jsx(InputNumber, { defaultValue: 2000, min: 500, max: 8000, style: { width: '100%' } })] })] }) })] }) })),
                                },
                                {
                                    key: 'data', label: '数据范围',
                                    children: (_jsx("div", { style: { padding: '0 20px 20px' }, children: _jsx(Section, { title: "\u9700\u8981\u7684\u60A3\u8005\u6570\u636E\u5207\u7247", children: [
                                                { key: 'patient', label: 'Patient', sub: '基本信息 / 过敏 / 体格' },
                                                { key: 'encounter', label: 'Encounter', sub: '当前就诊 / 科室 / 床位' },
                                                { key: 'condition', label: 'Condition', sub: '诊断 ICD-10' },
                                                { key: 'medication', label: 'MedicationRequest', sub: '当前医嘱' },
                                                { key: 'observation_egfr', label: 'Observation · eGFR', sub: '最近 7 天' },
                                                { key: 'observation_lft', label: 'Observation · 肝功能', sub: '最近 30 天' },
                                            ].map((d) => (_jsxs("div", { style: { padding: '10px 0', borderBottom: '1px dashed #f1f5f9', display: 'flex', justifyContent: 'space-between' }, children: [_jsxs("div", { children: [_jsx(Checkbox, { defaultChecked: true, style: { fontSize: 13 }, children: _jsx("strong", { children: d.label }) }), _jsx("div", { style: { marginLeft: 24, fontSize: 11, color: '#94a3b8' }, children: d.sub })] }), _jsx("code", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#94a3b8' }, children: d.key })] }, d.key))) }) })),
                                },
                                {
                                    key: 'tools', label: '工具 / Skill',
                                    children: (_jsxs("div", { style: { padding: '0 20px 20px' }, children: [_jsx(Section, { title: "\u5185\u90E8\u5DE5\u5177", children: _jsx(Checkbox.Group, { defaultValue: ['cdr_query', 'guideline_search'], children: _jsxs(Space, { direction: "vertical", children: [_jsx(Checkbox, { value: "cdr_query", children: "CDR \u67E5\u8BE2\uFF08\u60A3\u8005\u6863\u6848\u5168\u606F\u67E5\u8BE2\uFF09" }), _jsx(Checkbox, { value: "guideline_search", children: "\u6307\u5357\u68C0\u7D22\uFF08RAG\uFF09" }), _jsx(Checkbox, { value: "drug_dict", children: "\u836F\u54C1\u5B57\u5178\u67E5\u8BE2" })] }) }) }), _jsx(Section, { title: "\u5916\u90E8 Skill\uFF08\u6765\u81EA Skill \u7CFB\u7EDF\uFF09", children: _jsx("div", { style: { display: 'grid', gap: 8 }, children: [
                                                        { code: 'drug_interaction_check', name: '药物相互作用检查', mode: 'async' },
                                                        { code: 'dose_adjustment_egfr', name: '肾功能剂量调整', mode: 'sync' },
                                                        { code: 'tdm_simulator', name: 'TDM 浓度模拟', mode: 'async' },
                                                    ].map((s) => (_jsxs("div", { style: { padding: '10px 12px', border: '1px solid #e2e8f0', borderRadius: 6, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, children: [_jsxs("div", { children: [_jsx(Checkbox, { defaultChecked: true, children: s.name }), _jsx("code", { style: { marginLeft: 8, fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#94a3b8' }, children: s.code })] }), _jsx(StatusPill, { tone: s.mode === 'async' ? 'info' : 'success', children: s.mode })] }, s.code))) }) })] })),
                                },
                                {
                                    key: 'output', label: '输出 Schema',
                                    children: (_jsx("div", { style: { padding: '0 20px 20px' }, children: _jsx(Section, { title: "JSON Schema (Output)", subtitle: "\u667A\u80FD\u4F53\u8F93\u51FA\u5FC5\u987B\u6EE1\u8DB3\u6B64 schema\uFF0C\u5426\u5219\u89C6\u4E3A\u5931\u8D25", children: _jsx(TextArea, { rows: 20, style: { fontFamily: "'JetBrains Mono'", fontSize: 12 }, defaultValue: `{
  "type": "object",
  "required": ["risk_level", "findings", "suggestion"],
  "properties": {
    "risk_level": { "type": "string", "enum": ["high", "medium", "low", "normal"] },
    "findings": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "title": { "type": "string" },
          "detail": { "type": "string" },
          "evidence": {
            "type": "object",
            "properties": {
              "source": { "type": "string" },
              "quote":  { "type": "string" },
              "page":   { "type": "integer" }
            }
          }
        }
      }
    },
    "suggestion": { "type": "string" }
  }
}` }) }) })),
                                },
                                {
                                    key: 'canary', label: '灰度',
                                    children: (_jsxs("div", { style: { padding: '0 20px 20px' }, children: [_jsxs(Section, { title: "\u7070\u5EA6\u53D1\u5E03", children: [_jsx(KeyValue, { label: "\u7070\u5EA6\u6BD4\u4F8B", mono: true, children: "50%" }), _jsx(KeyValue, { label: "\u7070\u5EA6\u79D1\u5BA4", children: "\u5FC3\u8840\u7BA1\u5185\u79D1 / ICU" }), _jsx(KeyValue, { label: "\u81EA\u52A8\u8F6C\u5168\u91CF", children: "3 \u5929\u540E (2026-05-22)" })] }), _jsx(Section, { title: "\u7070\u5EA6\u671F\u95F4\u6307\u6807 (5/15 \u81F3\u4ECA)", children: _jsx("div", { style: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }, children: [
                                                        { label: '调用', value: '247', tone: '#0f172a' },
                                                        { label: '采纳率', value: '89%', tone: '#15803d' },
                                                        { label: '平均耗时', value: '12.5s', tone: '#0f172a' },
                                                        { label: '失败率', value: '0.4%', tone: '#15803d' },
                                                    ].map((m) => (_jsxs("div", { style: { padding: 12, background: '#fafaf9', borderRadius: 6, border: '1px solid #f1f5f9' }, children: [_jsx("div", { style: { fontSize: 10, color: '#94a3b8', letterSpacing: '0.08em', textTransform: 'uppercase' }, children: m.label }), _jsx("div", { style: { fontFamily: "'JetBrains Mono'", fontSize: 22, fontWeight: 600, color: m.tone, marginTop: 4 }, children: m.value })] }, m.label))) }) })] })),
                                },
                            ] }) }), _jsxs(Surface, { children: [_jsx("div", { style: { fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#2563eb', marginBottom: 4 }, children: "\u7248\u672C\u5386\u53F2" }), _jsx("div", { style: { fontSize: 12, color: '#94a3b8', marginBottom: 16 }, children: "\u6BCF\u6B21\u4FDD\u5B58\u751F\u6210\u65B0\u7248\u672C\uFF0C\u53EF\u5BF9\u6BD4 / \u56DE\u6EDA" }), versions.map((v) => (_jsxs("div", { style: {
                                    padding: '12px 0', borderBottom: '1px dashed #f1f5f9',
                                    opacity: v.current ? 1 : 0.7,
                                }, children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', marginBottom: 4 }, children: [_jsxs("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 14, fontWeight: 600, color: v.current ? '#2563eb' : '#475569' }, children: ["v", v.v] }), v.current && _jsx(StatusPill, { tone: "success", dot: true, children: "\u5F53\u524D" })] }), _jsx("div", { style: { fontSize: 12, color: '#475569', marginBottom: 4 }, children: v.note }), _jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#94a3b8' }, children: [_jsxs("span", { children: [v.author, " \u00B7 ", v.date] }), !v.current && (_jsxs(Space, { size: 4, children: [_jsx(Button, { size: "small", type: "link", style: { padding: 0, height: 'auto', fontSize: 11 }, children: "\u5BF9\u6BD4" }), _jsx(Button, { size: "small", type: "link", style: { padding: 0, height: 'auto', fontSize: 11 }, icon: _jsx(RollbackOutlined, {}), children: "\u56DE\u6EDA" })] }))] })] }, v.v)))] })] })] }));
}
function L({ children }) {
    return _jsx("span", { style: { fontSize: 12, fontWeight: 500, color: '#475569' }, children: children });
}

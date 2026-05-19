import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Input, InputNumber, Radio, Select, Space, Tooltip, } from 'antd';
import { ArrowLeftOutlined, CloseOutlined, PlusOutlined, ThunderboltOutlined, } from '@ant-design/icons';
import { Surface, StatusPill, RiskBadge } from '@/components/ui';
import { cohorts, cohortFieldMeta, cohortLabFields, cohortTemplates } from '@/mock/cohorts';
import { patients } from '@/mock';
const { TextArea } = Input;
// ─── 文本映射 ────────────────────────────────────────────
const opLabel = {
    eq: '等于',
    neq: '不等于',
    in: '属于',
    notIn: '不属于',
    contains: '包含',
    gt: '大于',
    gte: '≥',
    lt: '小于',
    lte: '≤',
    between: '之间',
    exists: '存在',
};
const visibilityOptions = [
    { value: 'private', label: '私有（仅我可见）' },
    { value: 'department', label: '科室共享' },
    { value: 'public', label: '全院公开' },
];
const refreshOptions = [
    { value: '1h', label: '每 1 小时' },
    { value: '4h', label: '每 4 小时' },
    { value: '24h', label: '每 24 小时' },
    { value: 'manual', label: '仅手动刷新' },
];
// ─── 工具：生成稳定 id ───────────────────────────────────
let _seq = 1000;
const uid = () => `c${++_seq}`;
// ─── 工具：把字段元信息按 value 取出 ──────────────────────
const fieldMetaOf = (f) => cohortFieldMeta.find((m) => m.value === f) ?? cohortFieldMeta[0];
// ─── 假装匹配：根据 rule 在 patients 中过滤一些"看起来对"的 ──
function pseudoMatch(rule, all) {
    if (!rule.conditions.length)
        return all.slice(0, 5);
    const matchOne = (p, c) => {
        const v = c.value;
        const arrIncludes = (haystack, needle) => typeof needle === 'string' && haystack.toLowerCase().includes(needle.toLowerCase());
        switch (c.field) {
            case 'dept':
                return typeof v === 'string' ? arrIncludes(p.deptName, v)
                    : Array.isArray(v) ? v.some((x) => arrIncludes(p.deptName, x)) : false;
            case 'ward':
                return arrIncludes(p.deptName, v);
            case 'diagnosis':
                return arrIncludes(p.primaryDiagnosis ?? '', v);
            case 'medication': {
                const meds = [
                    ...(p.medications ?? []).map((m) => m.drug),
                    ...(p.currentMedications ?? []).map((m) => m.name ?? ''),
                ].join(' ');
                if (c.op === 'exists')
                    return meds.length > 0;
                return arrIncludes(meds, v);
            }
            case 'lab': {
                if (c.fieldDetail === 'eGFR' && typeof p.egfr === 'number' && typeof v === 'number') {
                    if (c.op === 'lt')
                        return p.egfr < v;
                    if (c.op === 'lte')
                        return p.egfr <= v;
                    if (c.op === 'gt')
                        return p.egfr > v;
                    if (c.op === 'gte')
                        return p.egfr >= v;
                }
                return p.id % 3 === 0;
            }
            case 'age': {
                if (typeof v === 'number') {
                    if (c.op === 'gte')
                        return p.age >= v;
                    if (c.op === 'lte')
                        return p.age <= v;
                    if (c.op === 'between' && typeof c.value2 === 'number')
                        return p.age >= v && p.age <= c.value2;
                }
                return true;
            }
            case 'gender':
                return v === '男' ? p.gender === 'male' : v === '女' ? p.gender === 'female' : true;
            case 'stayDays':
                if (typeof v === 'number') {
                    if (c.op === 'gte')
                        return p.lengthOfStayDays >= v;
                    if (c.op === 'lte')
                        return p.lengthOfStayDays <= v;
                    if (c.op === 'between' && typeof c.value2 === 'number')
                        return p.lengthOfStayDays >= v && p.lengthOfStayDays <= c.value2;
                }
                return true;
            case 'riskLevel': {
                const map = { '高危': 'high', '中危': 'medium', '关注': 'low', '正常': 'normal' };
                if (typeof v === 'string')
                    return p.riskLevel === map[v];
                if (Array.isArray(v))
                    return v.some((x) => p.riskLevel === map[String(x)]);
                return true;
            }
            case 'allergy': {
                const a = (p.allergyDetails ?? []).map((x) => x.substance).concat(p.allergies ?? []).join(' ');
                if (c.op === 'exists')
                    return a.length > 0;
                return arrIncludes(a, v);
            }
            case 'tag':
                return (p.tags ?? []).some((t) => arrIncludes(t, v));
            case 'attendingPhysician':
                return arrIncludes(p.attendingPhysician ?? '', v);
            case 'admittedWithin':
                return true;
            default:
                return false;
        }
    };
    const matched = all.filter((p) => rule.combine === 'AND'
        ? rule.conditions.every((c) => matchOne(p, c))
        : rule.conditions.some((c) => matchOne(p, c)));
    if (matched.length === 0)
        return all.slice(0, 5);
    return matched;
}
// ─── 主组件 ──────────────────────────────────────────────
export default function CohortEditor() {
    const navigate = useNavigate();
    const { id } = useParams();
    const isEdit = !!id && id !== 'new';
    const initial = useMemo(() => (isEdit ? cohorts.find((c) => String(c.id) === id) : undefined), [id, isEdit]);
    const [name, setName] = useState(initial?.name ?? '');
    const [description, setDescription] = useState(initial?.description ?? '');
    const [type, setType] = useState(initial?.type ?? 'dynamic');
    const [visibility, setVisibility] = useState(initial?.visibility ?? 'department');
    const [refreshInterval, setRefreshInterval] = useState(initial?.refreshInterval ?? '1h');
    const [rule, setRule] = useState(initial?.rule ?? { combine: 'AND', conditions: [] });
    const setCombine = (combine) => setRule((r) => ({ ...r, combine }));
    const addCondition = () => {
        const meta = cohortFieldMeta[0];
        const vt = meta.valueType;
        const next = {
            id: uid(),
            field: meta.value,
            op: meta.ops[0],
            value: vt === 'number' || vt === 'lab' ? 0 : '',
        };
        setRule((r) => ({ ...r, conditions: [...r.conditions, next] }));
    };
    const updateCondition = (cid, patch) => {
        setRule((r) => ({
            ...r,
            conditions: r.conditions.map((c) => (c.id === cid ? { ...c, ...patch } : c)),
        }));
    };
    const removeCondition = (cid) => {
        setRule((r) => ({ ...r, conditions: r.conditions.filter((c) => c.id !== cid) }));
    };
    const applyTemplate = (tplId) => {
        const tpl = cohortTemplates.find((t) => t.id === tplId);
        if (!tpl)
            return;
        setRule({
            combine: tpl.rule.combine,
            conditions: tpl.rule.conditions.map((c) => ({ ...c, id: uid() })),
        });
    };
    const matched = useMemo(() => pseudoMatch(rule, patients), [rule]);
    const riskDist = useMemo(() => {
        const dist = { high: 0, medium: 0, low: 0, normal: 0 };
        matched.forEach((p) => { dist[p.riskLevel] += 1; });
        return dist;
    }, [matched]);
    const handleSave = () => {
        if (!name.trim()) {
            alert('请填写群组名称');
            return;
        }
        if (rule.conditions.length === 0) {
            alert('请至少添加一条规则');
            return;
        }
        const payload = {
            id: initial?.id ?? Date.now(),
            name, description, type, visibility,
            refreshInterval,
            rule,
            memberCount: matched.length,
            riskDistribution: riskDist,
        };
        // eslint-disable-next-line no-console
        console.log('[CohortEditor] save', payload);
        alert('保存成功');
        navigate(initial ? `/cohorts/${initial.id}` : '/cohorts');
    };
    // ─── Render ───────────────────────────────────────────
    return (_jsxs("div", { style: {
            margin: -24, height: 'calc(100vh - 52px)',
            display: 'flex', flexDirection: 'column',
            background: '#ffffff',
        }, children: [_jsxs("div", { style: {
                    flexShrink: 0, height: 52, padding: '0 20px',
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16,
                    background: '#ffffff',
                    boxShadow: '0 1px 0 rgba(15,23,42,0.04)',
                }, children: [_jsxs(Space, { size: 10, children: [_jsx(Button, { type: "text", icon: _jsx(ArrowLeftOutlined, {}), onClick: () => navigate('/cohorts') }), _jsxs("div", { style: { lineHeight: 1.3 }, children: [_jsx("div", { style: { fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }, children: isEdit ? '编辑群组' : '新建群组' }), _jsx("h2", { style: { margin: 0, fontSize: 15, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }, children: isEdit ? initial?.name ?? '群组' : (name.trim() ? name : '未命名群组') })] }), isEdit && initial && (_jsxs(Space, { size: 6, style: { marginLeft: 12 }, children: [_jsx(StatusPill, { tone: "info", children: initial.type === 'dynamic' ? '动态' : '静态' }), _jsx(StatusPill, { tone: "neutral", children: initial.ownerName })] }))] }), _jsxs(Space, { size: 6, children: [_jsx(Button, { onClick: () => navigate('/cohorts'), children: "\u53D6\u6D88" }), _jsx(Button, { type: "primary", onClick: handleSave, children: "\u4FDD\u5B58" })] })] }), _jsxs("div", { style: { flex: 1, display: 'flex', overflow: 'hidden' }, children: [_jsxs("div", { style: { flex: 1, overflow: 'auto', padding: '20px 24px', background: '#fafafa' }, children: [_jsxs(SectionBox, { title: "\u57FA\u672C\u4FE1\u606F", subtitle: "\u7FA4\u7EC4\u7684\u5143\u6570\u636E", children: [_jsx(Field, { label: "\u540D\u79F0", required: true, children: _jsx(Input, { value: name, onChange: (e) => setName(e.target.value), placeholder: "\u5982\uFF1A\u5FC3\u5185 ICU \u5728\u9662\u60A3\u8005", style: { maxWidth: 480 } }) }), _jsx(Field, { label: "\u63CF\u8FF0", children: _jsx(TextArea, { value: description, onChange: (e) => setDescription(e.target.value), rows: 2, placeholder: "\u7B80\u5355\u63CF\u8FF0\u8FD9\u4E2A\u7FA4\u7EC4\u7684\u4E34\u5E8A\u7528\u9014\u3001\u5165\u7EC4\u4F9D\u636E\uFF08\u53EF\u9009\uFF09", style: { maxWidth: 680 } }) }), _jsx(Field, { label: "\u7C7B\u578B", children: _jsxs(Radio.Group, { value: type, onChange: (e) => setType(e.target.value), children: [_jsx(Radio, { value: "dynamic", children: "\u52A8\u6001\uFF08\u5B9E\u65F6\u6309\u89C4\u5219\u5339\u914D\uFF09" }), _jsx(Radio, { value: "static", children: "\u9759\u6001\uFF08\u4E00\u6B21\u6027\u5FEB\u7167\uFF09" })] }) })] }), !isEdit && (_jsx(SectionBox, { title: "\u89C4\u5219\u6A21\u677F", subtitle: "\u4E00\u952E\u5E94\u7528\u5E38\u7528\u4E34\u5E8A\u573A\u666F", children: _jsx("div", { style: {
                                        display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10,
                                    }, children: cohortTemplates.map((t) => (_jsx(TemplateCard, { name: t.name, description: t.description, onApply: () => applyTemplate(t.id) }, t.id))) }) })), _jsx(SectionBox, { title: "\u89C4\u5219\u5B9A\u4E49", subtitle: "\u7EC4\u5408\u591A\u6761\u6761\u4EF6\u5708\u5B9A\u60A3\u8005", action: _jsxs(Space, { size: 6, children: [_jsx("span", { style: { fontSize: 11, color: '#71717a' }, children: "\u7EC4\u5408\u65B9\u5F0F" }), _jsx(Radio.Group, { size: "small", value: rule.combine, onChange: (e) => setCombine(e.target.value), optionType: "button", buttonStyle: "solid", options: [{ value: 'AND', label: 'AND 全部满足' }, { value: 'OR', label: 'OR 任一满足' }] })] }), children: _jsxs("div", { style: { display: 'flex', flexDirection: 'column', gap: 8 }, children: [rule.conditions.length === 0 && (_jsx("div", { style: {
                                                padding: '24px 16px',
                                                textAlign: 'center',
                                                color: '#a1a1aa',
                                                fontSize: 13,
                                                border: '1px dashed rgba(9,9,11,0.12)',
                                                borderRadius: 6,
                                                background: '#fafaf9',
                                            }, children: "\u6682\u65E0\u89C4\u5219\u3002\u70B9\u51FB\u4E0B\u65B9\"\u6DFB\u52A0\u6761\u4EF6\"\u5F00\u59CB\u6784\u5EFA\uFF0C\u6216\u4ECE\u4E0A\u65B9\u6A21\u677F\u4E00\u952E\u5E94\u7528\u3002" })), rule.conditions.map((c, idx) => (_jsx(ConditionRow, { index: idx, combine: rule.combine, condition: c, onChange: (patch) => updateCondition(c.id, patch), onRemove: () => removeCondition(c.id) }, c.id))), _jsx("div", { children: _jsx(Button, { icon: _jsx(PlusOutlined, {}), onClick: addCondition, style: { marginTop: 4 }, children: "\u6DFB\u52A0\u6761\u4EF6" }) })] }) }), _jsxs(SectionBox, { title: "\u9AD8\u7EA7\u8BBE\u7F6E", subtitle: "\u53EF\u89C1\u6027\u4E0E\u5237\u65B0\u7B56\u7565", children: [_jsx(Field, { label: "\u53EF\u89C1\u6027", children: _jsx(Radio.Group, { value: visibility, onChange: (e) => setVisibility(e.target.value), children: visibilityOptions.map((o) => (_jsx(Radio, { value: o.value, children: o.label }, o.value))) }) }), _jsxs(Field, { label: "\u5237\u65B0\u9891\u7387", children: [_jsx(Radio.Group, { value: refreshInterval, onChange: (e) => setRefreshInterval(e.target.value), disabled: type === 'static', children: refreshOptions.map((o) => (_jsx(Radio, { value: o.value, children: o.label }, o.value))) }), type === 'static' && (_jsx("div", { style: { fontSize: 11, color: '#a1a1aa', marginTop: 4 }, children: "\u9759\u6001\u7FA4\u7EC4\u4E0D\u4F1A\u81EA\u52A8\u5237\u65B0" }))] })] })] }), _jsxs("div", { style: {
                            width: 360, flexShrink: 0,
                            borderLeft: '1px solid rgba(9,9,11,0.08)',
                            background: '#ffffff',
                            overflow: 'auto', padding: 20,
                            display: 'flex', flexDirection: 'column', gap: 16,
                        }, children: [_jsxs("div", { children: [_jsx("div", { style: {
                                            fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
                                            textTransform: 'uppercase', color: '#2563eb', marginBottom: 4,
                                        }, children: "\u5B9E\u65F6\u9884\u89C8" }), _jsx("div", { style: { fontSize: 12, color: '#94a3b8' }, children: "\u6761\u4EF6\u6539\u53D8\u65F6\u5373\u65F6\u91CD\u7B97\uFF08mock\uFF09" })] }), _jsxs(Surface, { padding: 14, children: [_jsx("div", { style: {
                                            fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
                                            textTransform: 'uppercase', color: '#71717a', marginBottom: 8,
                                        }, children: "\u547D\u4E2D\u4EBA\u6570" }), _jsx("div", { style: {
                                            fontFamily: "'JetBrains Mono', monospace",
                                            fontSize: 32, fontWeight: 600, lineHeight: 1, letterSpacing: '-0.03em',
                                            color: '#09090b',
                                            fontVariantNumeric: 'tabular-nums',
                                        }, children: matched.length }), _jsxs("div", { style: { marginTop: 6, fontSize: 11, color: '#71717a' }, children: ["\u5171 ", patients.length, " \u540D\u5728\u9662\u5019\u9009\u60A3\u8005"] })] }), _jsxs("div", { children: [_jsx("div", { style: {
                                            fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
                                            textTransform: 'uppercase', color: '#71717a', marginBottom: 8,
                                        }, children: "\u98CE\u9669\u5206\u5E03" }), _jsx(RiskBar, { dist: riskDist, total: matched.length }), _jsxs("div", { style: {
                                            display: 'flex', justifyContent: 'space-between', marginTop: 10,
                                            fontSize: 11, color: '#3f3f46',
                                        }, children: [_jsx(RiskTick, { color: "#dc2626", label: "\u9AD8", count: riskDist.high }), _jsx(RiskTick, { color: "#d97706", label: "\u4E2D", count: riskDist.medium }), _jsx(RiskTick, { color: "#2563eb", label: "\u5173\u6CE8", count: riskDist.low }), _jsx(RiskTick, { color: "#16a34a", label: "\u6B63\u5E38", count: riskDist.normal })] })] }), _jsxs("div", { children: [_jsx("div", { style: {
                                            fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
                                            textTransform: 'uppercase', color: '#71717a', marginBottom: 8,
                                        }, children: "\u547D\u4E2D\u60A3\u8005 \u00B7 \u524D 10" }), _jsxs("div", { style: { display: 'flex', flexDirection: 'column' }, children: [matched.slice(0, 10).map((p) => (_jsxs("div", { style: {
                                                    display: 'flex', alignItems: 'center', gap: 8,
                                                    padding: '8px 0',
                                                    borderBottom: '1px solid rgba(9,9,11,0.04)',
                                                }, children: [_jsxs("div", { style: { flex: 1, minWidth: 0 }, children: [_jsx("div", { style: { fontSize: 12, color: '#09090b', fontWeight: 500, lineHeight: 1.3 }, children: p.name }), _jsxs("div", { style: {
                                                                    fontSize: 11, color: '#71717a', marginTop: 1,
                                                                    whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                                                                }, children: [_jsx("span", { style: { fontFamily: "'JetBrains Mono'" }, children: p.bedNo }), _jsx("span", { style: { margin: '0 6px', color: '#d4d4d8' }, children: "\u00B7" }), p.deptName] })] }), _jsx(RiskBadge, { level: p.riskLevel })] }, p.id))), matched.length === 0 && (_jsx("div", { style: { fontSize: 12, color: '#a1a1aa', padding: '8px 0' }, children: "\u65E0\u547D\u4E2D" }))] })] }), _jsx(Tooltip, { title: "\u4FDD\u5B58\u540E\u624D\u80FD\u5BF9\u7FA4\u7EC4\u8FD0\u884C\u667A\u80FD\u4F53", children: _jsx(Button, { icon: _jsx(ThunderboltOutlined, {}), block: true, disabled: true, children: "\u5BF9\u6B64\u7FA4\u7EC4\u8FD0\u884C\u667A\u80FD\u4F53" }) })] })] })] }));
}
// ─── 小组件 ──────────────────────────────────────────────
function SectionBox({ title, subtitle, action, children }) {
    return (_jsxs("section", { style: { marginBottom: 20 }, children: [_jsxs("header", { style: {
                    display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between',
                    gap: 12, marginBottom: 10,
                }, children: [_jsxs("div", { children: [_jsx("h3", { style: {
                                    margin: 0, fontSize: 11, fontWeight: 600, letterSpacing: '0.08em',
                                    textTransform: 'uppercase', color: '#71717a',
                                }, children: title }), subtitle && (_jsx("div", { style: { marginTop: 2, color: '#3f3f46', fontSize: 12 }, children: subtitle }))] }), action] }), _jsx(Surface, { padding: 16, children: children })] }));
}
function Field({ label, required, children }) {
    return (_jsxs("div", { style: { marginBottom: 14 }, children: [_jsxs("div", { style: {
                    fontSize: 12, fontWeight: 500, color: '#475569', marginBottom: 6,
                    display: 'flex', alignItems: 'center', gap: 4,
                }, children: [label, required && _jsx("span", { style: { color: '#dc2626' }, children: "*" })] }), children] }));
}
function TemplateCard({ name, description, onApply }) {
    return (_jsxs("div", { onClick: onApply, style: {
            cursor: 'pointer',
            border: '1px solid rgba(9,9,11,0.08)',
            borderRadius: 8,
            padding: 12,
            background: '#ffffff',
            transition: 'border-color 140ms cubic-bezier(0.2,0.8,0.2,1), background 140ms',
            position: 'relative',
        }, onMouseEnter: (e) => {
            e.currentTarget.style.borderColor = '#2563eb';
            e.currentTarget.style.background = '#eff6ff';
        }, onMouseLeave: (e) => {
            e.currentTarget.style.borderColor = 'rgba(9,9,11,0.08)';
            e.currentTarget.style.background = '#ffffff';
        }, children: [_jsx("div", { style: { fontSize: 13, fontWeight: 600, color: '#09090b', marginBottom: 4 }, children: name }), _jsx("div", { style: { fontSize: 11, color: '#71717a', lineHeight: 1.5, minHeight: 33 }, children: description }), _jsx("div", { style: {
                    marginTop: 8, fontSize: 11, fontWeight: 500, color: '#2563eb',
                    display: 'flex', alignItems: 'center', gap: 4,
                }, children: "\u5E94\u7528\u6B64\u6A21\u677F \u2192" })] }));
}
function ConditionRow({ index, combine, condition, onChange, onRemove }) {
    const meta = fieldMetaOf(condition.field);
    const onFieldChange = (f) => {
        const nextMeta = fieldMetaOf(f);
        const nextOp = nextMeta.ops[0];
        const patch = {
            field: f,
            op: nextOp,
            value: nextMeta.valueType === 'number' ? 0 : '',
            value2: undefined,
            fieldDetail: nextMeta.valueType === 'lab' ? cohortLabFields[0] : undefined,
            unit: 'unit' in nextMeta ? nextMeta.unit : undefined,
        };
        onChange(patch);
    };
    return (_jsxs("div", { style: {
            display: 'flex', alignItems: 'center', gap: 8,
            padding: '8px 10px',
            background: '#ffffff',
            border: '1px solid rgba(9,9,11,0.08)',
            borderRadius: 6,
        }, children: [_jsx("div", { style: {
                    minWidth: 36, height: 22, padding: '0 6px',
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                    background: combine === 'AND' ? '#dbeafe' : '#fef3c7',
                    color: combine === 'AND' ? '#1e40af' : '#92400e',
                    fontSize: 10, fontWeight: 600, letterSpacing: '0.05em',
                    borderRadius: 3, fontFamily: "'JetBrains Mono', monospace",
                }, children: index === 0 ? '当' : combine }), _jsx(Select, { size: "middle", value: condition.field, onChange: onFieldChange, style: { width: 130 }, options: cohortFieldMeta.map((m) => ({ value: m.value, label: m.label })) }), meta.valueType === 'lab' && (_jsx(Select, { size: "middle", value: condition.fieldDetail ?? cohortLabFields[0], onChange: (v) => onChange({ fieldDetail: v }), style: { width: 130 }, options: cohortLabFields.map((l) => ({ value: l, label: l })) })), _jsx(Select, { size: "middle", value: condition.op, onChange: (op) => {
                    // 切换到/离开 between，调整 value2
                    const patch = { op };
                    if (op !== 'between')
                        patch.value2 = undefined;
                    onChange(patch);
                }, style: { width: 90 }, options: meta.ops.map((o) => ({ value: o, label: opLabel[o] })) }), _jsx(ValueControl, { condition: condition, meta: meta, onChange: onChange }), _jsx("div", { style: { flex: 1 } }), _jsx(Tooltip, { title: "\u5220\u9664\u6761\u4EF6", children: _jsx(Button, { type: "text", size: "small", icon: _jsx(CloseOutlined, { style: { fontSize: 11 } }), onClick: onRemove }) })] }));
}
function ValueControl({ condition, meta, onChange }) {
    const unit = ('unit' in meta ? meta.unit : undefined);
    // exists 操作符无需值
    if (condition.op === 'exists') {
        return _jsx("span", { style: { fontSize: 12, color: '#71717a' }, children: "\uFF08\u65E0\u9700\u503C\uFF09" });
    }
    // enum
    if (meta.valueType === 'enum') {
        const opts = ('options' in meta ? meta.options : []) ?? [];
        const multi = condition.op === 'in' || condition.op === 'notIn';
        return (_jsx(Select, { mode: multi ? 'multiple' : undefined, value: multi
                ? (Array.isArray(condition.value) ? condition.value : (condition.value ? [condition.value] : []))
                : (Array.isArray(condition.value) ? condition.value[0] : condition.value), onChange: (v) => onChange({ value: v }), style: { minWidth: 180, maxWidth: 320 }, options: opts.map((o) => ({ value: o, label: o })), placeholder: "\u9009\u62E9" }));
    }
    // number / lab
    if (meta.valueType === 'number' || meta.valueType === 'lab') {
        if (condition.op === 'between') {
            return (_jsxs(Space, { size: 6, children: [_jsx(InputNumber, { value: typeof condition.value === 'number' ? condition.value : undefined, onChange: (v) => onChange({ value: typeof v === 'number' ? v : 0 }), style: { width: 90 }, placeholder: "\u4E0B\u9650" }), _jsx("span", { style: { fontSize: 12, color: '#71717a' }, children: "\u81F3" }), _jsx(InputNumber, { value: typeof condition.value2 === 'number' ? condition.value2 : undefined, onChange: (v) => onChange({ value2: typeof v === 'number' ? v : 0 }), style: { width: 90 }, placeholder: "\u4E0A\u9650" }), unit && _jsx("span", { style: { fontSize: 12, color: '#71717a' }, children: unit })] }));
        }
        return (_jsxs(Space, { size: 6, children: [_jsx(InputNumber, { value: typeof condition.value === 'number' ? condition.value : undefined, onChange: (v) => onChange({ value: typeof v === 'number' ? v : 0 }), style: { width: 110 }, placeholder: "\u503C" }), unit && _jsx("span", { style: { fontSize: 12, color: '#71717a' }, children: unit })] }));
    }
    // text
    const placeholder = ('placeholder' in meta ? meta.placeholder : '') ?? '';
    return (_jsx(Input, { value: typeof condition.value === 'string' ? condition.value : String(condition.value ?? ''), onChange: (e) => onChange({ value: e.target.value }), placeholder: placeholder, style: { width: 240 } }));
}
function RiskBar({ dist, total }) {
    const safeTotal = Math.max(total, 1);
    const seg = (n, color, _label) => {
        const pct = (n / safeTotal) * 100;
        if (pct === 0)
            return null;
        return (_jsx("div", { style: {
                height: '100%', flexBasis: `${pct}%`, background: color,
            } }));
    };
    return (_jsxs("div", { style: {
            display: 'flex', height: 8, borderRadius: 4, overflow: 'hidden',
            background: '#f4f4f5',
        }, children: [seg(dist.high, '#dc2626', '高'), seg(dist.medium, '#d97706', '中'), seg(dist.low, '#2563eb', '关注'), seg(dist.normal, '#16a34a', '正常')] }));
}
function RiskTick({ color, label, count }) {
    return (_jsxs("span", { style: { display: 'inline-flex', alignItems: 'center', gap: 4 }, children: [_jsx("span", { style: { width: 6, height: 6, borderRadius: 2, background: color } }), _jsx("span", { children: label }), _jsx("span", { style: {
                    fontFamily: "'JetBrains Mono', monospace", fontWeight: 600,
                    color: '#09090b', fontVariantNumeric: 'tabular-nums',
                }, children: count })] }));
}

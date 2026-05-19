import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// RunWizard - 统一执行向导，支持 1×1 / 1×N / N×1 / N×N
import { Space, Button, Radio, Steps, Avatar, Checkbox, Select, message } from 'antd';
import { ArrowLeftOutlined, PlayCircleOutlined, ArrowRightOutlined, CheckCircleFilled } from '@ant-design/icons';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMemo, useState } from 'react';
import { patients, cohorts, agents } from '@/mock';
import { Surface, PageTitle, StatusPill, KeyValue, Section } from '@/components/ui';
import { stageInfo } from '@/mock/agents';
export default function RunNew() {
    const navigate = useNavigate();
    const [params] = useSearchParams();
    // ── 从 URL 预填 ──
    const preSinglePatient = params.get('patient');
    const preMultiPatients = params.get('patients')?.split(',').filter(Boolean) ?? [];
    const preCohort = params.get('cohort');
    const preSingleAgent = params.get('agent');
    const preMultiAgents = params.get('agents')?.split(',').filter(Boolean) ?? [];
    const preAgentGroup = params.get('agentGroup');
    // ── State ──
    const [step, setStep] = useState(0);
    const [patientSource, setPatientSource] = useState(() => preCohort ? 'cohort' : preMultiPatients.length > 0 ? 'multiple' : 'single');
    const [agentSource, setAgentSource] = useState(() => preAgentGroup ? 'group' : preMultiAgents.length > 0 ? 'multiple' : 'single');
    const [selectedPatient, setSelectedPatient] = useState(preSinglePatient ?? undefined);
    const [selectedPatients, setSelectedPatients] = useState(preMultiPatients);
    const [selectedCohort, setSelectedCohort] = useState(preCohort ?? undefined);
    const [selectedAgent, setSelectedAgent] = useState(preSingleAgent ?? undefined);
    const [selectedAgents, setSelectedAgents] = useState(preMultiAgents);
    const [selectedAgentGroup, setSelectedAgentGroup] = useState(preAgentGroup ?? undefined);
    const [mode, setMode] = useState('async');
    const [priority, setPriority] = useState('normal');
    // ── Derived ──
    const patientCount = patientSource === 'single' ? (selectedPatient ? 1 : 0)
        : patientSource === 'multiple' ? selectedPatients.length
            : selectedCohort ? (cohorts.find((c) => String(c.id) === selectedCohort)?.memberCount ?? 0) : 0;
    const agentCount = agentSource === 'single' ? (selectedAgent ? 1 : 0)
        : agentSource === 'multiple' ? selectedAgents.length
            : selectedAgentGroup ? 4 : 0; // mock: agent group 默认 4 个节点
    const totalTasks = patientCount * agentCount;
    // ── 4 种组合判定 ──
    const combo = useMemo(() => {
        if (patientCount === 1 && agentCount === 1)
            return { code: '1x1', label: '单点决策', desc: '单个智能体对单个患者' };
        if (patientCount > 1 && agentCount === 1)
            return { code: '1xN', label: '群组批量', desc: '单个智能体批量跑多个患者' };
        if (patientCount === 1 && agentCount > 1)
            return { code: 'Nx1', label: 'DAG 全流程', desc: '多个智能体协同分析单个患者' };
        if (patientCount > 1 && agentCount > 1)
            return { code: 'NxN', label: '大批量', desc: '多个智能体跑多个患者，最复杂模式' };
        return { code: '—', label: '待配置', desc: '请完成 Step 1 和 Step 2' };
    }, [patientCount, agentCount]);
    const canProceed1 = patientCount > 0;
    const canProceed2 = agentCount > 0;
    const canSubmit = canProceed1 && canProceed2;
    const submit = () => {
        message.success(`已提交执行 · ${totalTasks} 个任务进入队列`);
        setTimeout(() => navigate('/tasks'), 500);
    };
    return (_jsxs("div", { children: [_jsx("div", { style: { marginBottom: 16 }, children: _jsx(Button, { type: "text", icon: _jsx(ArrowLeftOutlined, {}), onClick: () => navigate(-1), children: "\u8FD4\u56DE" }) }), _jsx(PageTitle, { eyebrow: "\u65B0\u5EFA\u6267\u884C", title: "\u8FD0\u884C\u667A\u80FD\u4F53", description: "\u9009\u62E9\u60A3\u8005\u6E90 + \u667A\u80FD\u4F53\uFF0C\u63D0\u4EA4\u540E\u4EA7\u751F\u5F85\u529E\u4EFB\u52A1\u548C\u7ED3\u6784\u5316\u62A5\u544A" }), _jsx(Surface, { inset: true, padding: 14, style: { marginBottom: 20 }, children: _jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 16 }, children: [_jsx("div", { style: {
                                width: 44, height: 44, borderRadius: 8,
                                background: '#ffffff', border: '1px solid rgba(9,9,11,0.08)',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                fontFamily: "'JetBrains Mono'", fontSize: 14, fontWeight: 700,
                                color: combo.code === '—' ? '#a1a1aa' : '#2563eb',
                                flexShrink: 0,
                            }, children: combo.code }), _jsxs("div", { style: { flex: 1 }, children: [_jsx("div", { style: { fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#2563eb', marginBottom: 4 }, children: combo.label }), _jsx("div", { style: { fontSize: 13, color: '#3f3f46' }, children: combo.desc })] }), _jsxs("div", { style: { fontFamily: "'JetBrains Mono'", fontSize: 12, color: '#71717a', display: 'flex', gap: 16 }, children: [_jsxs("span", { children: [_jsx("span", { style: { color: '#a1a1aa' }, children: "\u60A3\u8005" }), " ", _jsx("strong", { style: { color: '#09090b', fontSize: 16 }, children: patientCount })] }), _jsx("span", { style: { color: '#d4d4d8', alignSelf: 'center' }, children: "\u00D7" }), _jsxs("span", { children: [_jsx("span", { style: { color: '#a1a1aa' }, children: "\u667A\u80FD\u4F53" }), " ", _jsx("strong", { style: { color: '#09090b', fontSize: 16 }, children: agentCount })] }), _jsx("span", { style: { color: '#d4d4d8', alignSelf: 'center' }, children: "=" }), _jsxs("span", { children: [_jsx("span", { style: { color: '#a1a1aa' }, children: "\u4EFB\u52A1" }), " ", _jsx("strong", { style: { color: '#2563eb', fontSize: 16 }, children: totalTasks })] })] })] }) }), _jsx(Steps, { current: step, size: "small", style: { marginBottom: 20 }, items: [
                    { title: '选择患者', description: patientCount > 0 ? `${patientCount} 人` : '尚未选择' },
                    { title: '选择智能体', description: agentCount > 0 ? `${agentCount} 个` : '尚未选择' },
                    { title: '确认 & 提交', description: totalTasks > 0 ? `${totalTasks} 个任务` : '—' },
                ] }), step === 0 && (_jsxs(Surface, { children: [_jsx(Section, { title: "Step 1 \u00B7 \u60A3\u8005\u6E90", subtitle: "\u5355\u4E2A / \u591A\u4E2A / \u6574\u4E2A\u7FA4\u7EC4" }), _jsx(Radio.Group, { value: patientSource, onChange: (e) => setPatientSource(e.target.value), style: { marginBottom: 16 }, children: _jsxs(Space, { direction: "vertical", size: 8, children: [_jsx(Radio, { value: "single", children: "\u5355\u4E2A\u60A3\u8005 \u2014 \u5728\u67D0\u4E00\u4E2A\u60A3\u8005\u4E0A\u6267\u884C" }), _jsx(Radio, { value: "multiple", children: "\u591A\u4E2A\u60A3\u8005 \u2014 \u624B\u9009\u591A\u4E2A\u60A3\u8005\u6279\u91CF\u6267\u884C" }), _jsx(Radio, { value: "cohort", children: "\u60A3\u8005\u7FA4\u7EC4 \u2014 \u6574\u4E2A\u7FA4\u7EC4\u7684\u6210\u5458\uFF08\u63A8\u8350\u7528\u4E8E\u5B9A\u65F6\u6279\u91CF\uFF09" })] }) }), patientSource === 'single' && (_jsx(Select, { showSearch: true, placeholder: "\u641C\u7D22\u60A3\u8005\uFF08\u59D3\u540D / MRN / \u5E8A\u53F7\uFF09", style: { width: '100%' }, value: selectedPatient, onChange: setSelectedPatient, optionFilterProp: "label", options: patients.map((p) => ({
                            value: String(p.id),
                            label: `${p.name} · ${p.bedNo} · ${p.deptName} · ${p.primaryDiagnosis}`,
                        })) })), patientSource === 'multiple' && (_jsx(Select, { mode: "multiple", placeholder: "\u52FE\u9009\u591A\u4E2A\u60A3\u8005", style: { width: '100%' }, value: selectedPatients, onChange: setSelectedPatients, optionFilterProp: "label", maxTagCount: 3, options: patients.map((p) => ({
                            value: String(p.id),
                            label: `${p.name} · ${p.bedNo} · ${p.deptName}`,
                        })) })), patientSource === 'cohort' && (_jsx(Select, { showSearch: true, placeholder: "\u9009\u62E9\u60A3\u8005\u7FA4\u7EC4", style: { width: '100%' }, value: selectedCohort, onChange: setSelectedCohort, options: cohorts.map((c) => ({
                            value: String(c.id),
                            label: `${c.name} (${c.memberCount} 人) · ${c.type === 'dynamic' ? '动态' : '静态'}`,
                        })) })), _jsxs("div", { style: { marginTop: 20, paddingTop: 16, borderTop: '1px solid rgba(9,9,11,0.08)', display: 'flex', justifyContent: 'space-between' }, children: [_jsx("div", { style: { fontSize: 12, color: '#71717a' }, children: patientCount > 0 ? `✓ 已选 ${patientCount} 人` : '请完成患者选择' }), _jsx(Button, { type: "primary", disabled: !canProceed1, onClick: () => setStep(1), icon: _jsx(ArrowRightOutlined, {}), children: "\u4E0B\u4E00\u6B65" })] })] })), step === 1 && (_jsxs(Surface, { children: [_jsx(Section, { title: "Step 2 \u00B7 \u667A\u80FD\u4F53", subtitle: "\u5355\u4E2A / \u591A\u4E2A / \u667A\u80FD\u4F53\u7EC4\uFF08DAG\uFF09" }), _jsx(Radio.Group, { value: agentSource, onChange: (e) => setAgentSource(e.target.value), style: { marginBottom: 16 }, children: _jsxs(Space, { direction: "vertical", size: 8, children: [_jsx(Radio, { value: "single", children: "\u5355\u4E2A\u667A\u80FD\u4F53 \u2014 \u7528\u4E00\u4E2A AI \u80FD\u529B" }), _jsx(Radio, { value: "multiple", children: "\u591A\u4E2A\u667A\u80FD\u4F53 \u2014 \u5E76\u884C\u7528 N \u4E2A\u80FD\u529B\uFF08\u8F93\u51FA\u72EC\u7ACB\uFF09" }), _jsx(Radio, { value: "group", children: "\u667A\u80FD\u4F53\u7EC4\uFF08DAG\uFF09\u2014 \u7F16\u6392\u597D\u7684\u4E32\u884C/\u5E76\u884C\u6D41\u7A0B\uFF08\u63A8\u8350\u7528\u4E8E\u590D\u6742\u573A\u666F\uFF09" })] }) }), agentSource === 'single' && (_jsx(Select, { showSearch: true, placeholder: "\u641C\u7D22\u667A\u80FD\u4F53\uFF08\u5171 37 \u4E2A\uFF09", style: { width: '100%' }, value: selectedAgent, onChange: setSelectedAgent, optionFilterProp: "label", options: agents.map((a) => ({
                            value: String(a.id),
                            label: `${a.name} (v${a.currentVersion}) · ${a.category} · ${a.stages.map((s) => stageInfo[s].label).join('/')}`,
                        })) })), agentSource === 'multiple' && (_jsx(Select, { mode: "multiple", placeholder: "\u52FE\u9009\u591A\u4E2A\u667A\u80FD\u4F53", style: { width: '100%' }, value: selectedAgents, onChange: setSelectedAgents, optionFilterProp: "label", maxTagCount: 3, options: agents.map((a) => ({
                            value: String(a.id),
                            label: `${a.name} · ${a.category}`,
                        })) })), agentSource === 'group' && (_jsx(Select, { placeholder: "\u9009\u62E9\u667A\u80FD\u4F53\u7EC4\uFF08\u5DF2\u7F16\u6392\u7684 DAG\uFF09", style: { width: '100%' }, value: selectedAgentGroup, onChange: setSelectedAgentGroup, options: [
                            { value: '30001', label: '抗菌药物全流程审查组 (5 节点)' },
                            { value: '30002', label: '出院全流程组 (4 节点)' },
                            { value: '30003', label: '危急值响应组 (3 节点)' },
                        ] })), _jsxs("div", { style: { marginTop: 20, paddingTop: 16, borderTop: '1px solid rgba(9,9,11,0.08)', display: 'flex', justifyContent: 'space-between' }, children: [_jsx(Button, { onClick: () => setStep(0), children: "\u4E0A\u4E00\u6B65" }), _jsx(Button, { type: "primary", disabled: !canProceed2, onClick: () => setStep(2), icon: _jsx(ArrowRightOutlined, {}), children: "\u4E0B\u4E00\u6B65" })] })] })), step === 2 && (_jsxs(Surface, { children: [_jsx(Section, { title: "Step 3 \u00B7 \u786E\u8BA4\u4E0E\u63D0\u4EA4" }), _jsxs("div", { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }, children: [_jsxs(Surface, { inset: true, padding: 14, children: [_jsx("div", { style: { fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 10 }, children: "\u60A3\u8005\u6E90" }), patientSource === 'single' && selectedPatient && (() => {
                                        const p = patients.find((x) => String(x.id) === selectedPatient);
                                        return p ? (_jsxs(Space, { children: [_jsx(Avatar, { size: 32, style: { background: 'linear-gradient(135deg, #2563eb, #3b82f6)', fontWeight: 600 }, children: p.name.charAt(0) }), _jsxs("div", { children: [_jsx("div", { style: { fontWeight: 500 }, children: p.name }), _jsxs("div", { style: { fontSize: 11, color: '#71717a', fontFamily: "'JetBrains Mono'" }, children: [p.bedNo, " \u00B7 ", p.deptName] })] })] })) : null;
                                    })(), patientSource === 'multiple' && (_jsxs("div", { children: [_jsxs("div", { style: { fontFamily: "'JetBrains Mono'", fontSize: 22, fontWeight: 600, color: '#0f172a' }, children: [selectedPatients.length, " \u4EBA"] }), _jsx("div", { style: { fontSize: 11, color: '#71717a', marginTop: 4 }, children: "\u624B\u9009\u60A3\u8005\u6279\u91CF" })] })), patientSource === 'cohort' && selectedCohort && (() => {
                                        const c = cohorts.find((x) => String(x.id) === selectedCohort);
                                        return c ? (_jsxs("div", { children: [_jsx("div", { style: { fontWeight: 500, marginBottom: 2 }, children: c.name }), _jsxs("div", { style: { fontSize: 11, color: '#71717a' }, children: [_jsx("span", { style: { fontFamily: "'JetBrains Mono'" }, children: c.memberCount }), " \u4EBA \u00B7 ", c.type === 'dynamic' ? '动态群组' : '静态快照'] })] })) : null;
                                    })()] }), _jsxs(Surface, { inset: true, padding: 14, children: [_jsx("div", { style: { fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 10 }, children: "\u667A\u80FD\u4F53" }), agentSource === 'single' && selectedAgent && (() => {
                                        const a = agents.find((x) => String(x.id) === selectedAgent);
                                        return a ? (_jsxs("div", { children: [_jsxs("div", { style: { fontWeight: 500 }, children: [a.name, " ", _jsxs("span", { style: { fontFamily: "'JetBrains Mono'", color: '#a1a1aa', marginLeft: 4 }, children: ["v", a.currentVersion] })] }), _jsx("div", { style: { marginTop: 4 }, children: _jsx(StatusPill, { tone: "accent", children: a.category }) })] })) : null;
                                    })(), agentSource === 'multiple' && (_jsxs("div", { children: [_jsxs("div", { style: { fontFamily: "'JetBrains Mono'", fontSize: 22, fontWeight: 600, color: '#0f172a' }, children: [selectedAgents.length, " \u4E2A"] }), _jsx("div", { style: { fontSize: 11, color: '#71717a', marginTop: 4 }, children: "\u5E76\u884C\u6267\u884C\uFF0C\u8F93\u51FA\u72EC\u7ACB" })] })), agentSource === 'group' && (_jsxs("div", { children: [_jsx("div", { style: { fontWeight: 500 }, children: "\u667A\u80FD\u4F53\u7EC4 \u00B7 DAG" }), _jsx("div", { style: { fontSize: 11, color: '#71717a', marginTop: 2 }, children: "4 \u4E2A\u8282\u70B9\u6309\u4F9D\u8D56\u5173\u7CFB\u7F16\u6392" })] }))] })] }), _jsxs(Section, { title: "\u6267\u884C\u914D\u7F6E", children: [_jsxs("div", { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }, children: [_jsxs("div", { children: [_jsx("div", { style: { fontSize: 12, color: '#3f3f46', marginBottom: 6 }, children: "\u6267\u884C\u6A21\u5F0F" }), _jsx(Radio.Group, { value: mode, onChange: (e) => setMode(e.target.value), children: _jsxs(Space, { direction: "vertical", size: 4, children: [_jsx(Radio, { value: "async", children: "\u5F02\u6B65\uFF08\u63A8\u8350\uFF09\u2014 \u540E\u53F0\u6267\u884C\uFF0C\u5B8C\u6210\u540E\u901A\u77E5" }), _jsx(Radio, { value: "sync", children: "\u540C\u6B65 \u2014 \u7B49\u5F85\u7ED3\u679C\uFF08\u5C0F\u89C4\u6A21\u624D\u7528\uFF09" })] }) })] }), _jsxs("div", { children: [_jsx("div", { style: { fontSize: 12, color: '#3f3f46', marginBottom: 6 }, children: "\u4F18\u5148\u7EA7" }), _jsx(Radio.Group, { value: priority, onChange: (e) => setPriority(e.target.value), children: _jsxs(Space, { direction: "vertical", size: 4, children: [_jsx(Radio, { value: "high", children: "\u9AD8 \u2014 \u961F\u5217\u524D\u5217" }), _jsx(Radio, { value: "normal", children: "\u6B63\u5E38" }), _jsx(Radio, { value: "low", children: "\u4F4E \u2014 \u95F2\u65F6\u6267\u884C" })] }) })] })] }), _jsx(Checkbox, { style: { marginTop: 16 }, defaultChecked: true, children: "\u6267\u884C\u5B8C\u6210\u540E\u901A\u77E5\u6211\uFF08\u7AD9\u5185 + \u77ED\u4FE1\uFF09" })] }), _jsx(Section, { title: "\u9884\u89C8", children: _jsxs(Surface, { inset: true, padding: 14, children: [_jsxs(KeyValue, { label: "\u7EC4\u5408\u7C7B\u578B", mono: true, children: [combo.code, " \u00B7 ", combo.label] }), _jsx(KeyValue, { label: "\u9884\u8BA1\u4EFB\u52A1\u6570", mono: true, children: totalTasks }), _jsx(KeyValue, { label: "\u9884\u8BA1\u8017\u65F6", mono: true, children: combo.code === '1x1' ? '5-15s' :
                                        combo.code === '1xN' ? `${Math.ceil(patientCount * 5 / 60)}-${Math.ceil(patientCount * 15 / 60)} 分钟` :
                                            combo.code === 'Nx1' ? '30-60s' :
                                                `${Math.ceil(totalTasks * 5 / 60)}-${Math.ceil(totalTasks * 15 / 60)} 分钟` }), _jsx(KeyValue, { label: "\u5B8C\u6210\u540E", mono: true, children: _jsxs("span", { style: { color: '#16a34a' }, children: [_jsx(CheckCircleFilled, { style: { marginRight: 4 } }), "\u4EA7\u751F ", totalTasks, " \u4E2A\u4EFB\u52A1 + N \u4EFD\u62A5\u544A"] }) })] }) }), _jsxs("div", { style: { marginTop: 20, paddingTop: 16, borderTop: '1px solid rgba(9,9,11,0.08)', display: 'flex', justifyContent: 'space-between' }, children: [_jsx(Button, { onClick: () => setStep(1), children: "\u4E0A\u4E00\u6B65" }), _jsxs(Space, { children: [_jsx(Button, { children: "\u4FDD\u5B58\u4E3A\u6A21\u677F" }), _jsx(Button, { type: "primary", disabled: !canSubmit, icon: _jsx(PlayCircleOutlined, {}), onClick: submit, children: "\u7ACB\u5373\u6267\u884C" })] })] })] }))] }));
}

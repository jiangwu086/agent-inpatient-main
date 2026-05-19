import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
// 患者详情 v3 · 核心是 AI 报告 + 可执行智能体，档案次要
import { Button, Space, Avatar, Tabs, Input, Tooltip, Segmented, Checkbox, Drawer, Modal, Progress } from 'antd';
import { ArrowLeftOutlined, DownloadOutlined, PlayCircleOutlined, CheckCircleFilled, ExclamationCircleFilled, ClockCircleOutlined, AlertOutlined, ThunderboltFilled, FileTextOutlined, RightOutlined, CheckOutlined, RollbackOutlined, StopOutlined, AppstoreOutlined, UnorderedListOutlined, LoadingOutlined, } from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { useRef, useState, useMemo, useEffect } from 'react';
import { patients, runsByPatient, agents, currentHospital } from '@/mock';
import { RiskBadge, StatusPill } from '@/components/ui';
import { HisBox, HisGrid, BlockLine, SectionNav, useSectionSpy } from '@/components/clinical/his';
const statusConf = {
    success: { icon: _jsx(CheckCircleFilled, {}), color: '#15803d', label: '已确认', tone: 'success' },
    attention: { icon: _jsx(ExclamationCircleFilled, {}), color: '#dc2626', label: '需处理', tone: 'danger' },
    pending: { icon: _jsx(ClockCircleOutlined, {}), color: '#d97706', label: '待审', tone: 'warning' },
    failed: { icon: _jsx(AlertOutlined, {}), color: '#b91c1c', label: '失败', tone: 'danger' },
};
const archiveSections = [
    { id: 'sec-basic', label: '病案首页' },
    { id: 'sec-vitals', label: '入院体征' },
    { id: 'sec-history', label: '病史' },
    { id: 'sec-allergy', label: '过敏' },
    { id: 'sec-diagnosis', label: '诊断' },
    { id: 'sec-meds', label: '当前医嘱' },
    { id: 'sec-labs', label: '化验' },
    { id: 'sec-micro', label: '微生物' },
    { id: 'sec-imaging', label: '影像' },
    { id: 'sec-progress', label: '病程' },
    { id: 'sec-io', label: '出入量' },
];
function fmtDate(s) {
    if (!s)
        return '—';
    return new Date(s).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}
const mockAgentOutputs = {
    '医嘱审核 & 实时干预': {
        title: '万古霉素剂量需调整（CKD 3b）',
        riskLevel: 'high',
        output: [
            '【AI 实时审方】启动…',
            '> 拉取患者实验室数据：eGFR 28 mL/min · ALT 42 U/L · 白蛋白 26.5 g/L',
            '> 拉取当前医嘱：万古霉素 1g iv q12h（开方时间 2026-05-19 09:32）',
            '> 调用规则引擎匹配：抗菌药物剂量调整规则（Sanford 2024 + DDI 库 v3.2）',
            '',
            '【主结论】',
            '审查结果：不通过（剂量过高）',
            '',
            '【依据】',
            '患者 eGFR=28 mL/min（CKD 3b），按 Matzke 公式：',
            '  - 维持剂量应降至 1g q24h',
            '  - 谷浓度目标 10-15 mg/L',
            '当前总日剂量 2g，按肌酐清除率应降至 1g/日',
            '',
            '【风险点】',
            '1. [高危] 剂量过高（CKD 3b）— 总日剂量 2g 应降至 1g/日（Sanford 2024）',
            '2. [中] 需 TDM 监测 — 给药 24h 后采血测谷浓度（TDM 规则 v1.2）',
            '3. [低] 潜在肾毒性叠加 — 同期使用呋塞米 20mg bid（DDI 库）',
            '',
            '【建议方案】',
            '调整为：万古霉素 1g iv q24h',
            '  ① 首剂 25 mg/kg（按 70kg 计 1.75g）',
            '  ② 给药 24h 后采血测谷浓度（10-15 mg/L）',
            '  ③ 每 48h 复查肾功能，必要时再调整',
            '  ④ 停用呋塞米或换螺内酯，降低肾毒性叠加',
            '',
            '【执行完成】',
            '生成结构化审方单 RPT-12001，等待药师确认。',
        ].join('\n'),
    },
    '药学查房': {
        title: '住院日 D3 查房要点',
        riskLevel: 'medium',
        output: [
            '【AI 查房助手】启动…',
            '> 汇总过去 24h 数据：医嘱 / 体征 / 化验 / 病程',
            '> 患者 王某某 男 56 岁 急性 NSTEMI 入院 D3',
            '',
            '【病情评估】',
            '入院第 3 天，气管插管 + 呼吸机辅助通气，最高 T 38.6℃，',
            '感染指标较前下降：CRP 80 → 较前 91 mg/L 下降 12%，PCT 1.55 ng/mL',
            '肾功能稳定：CR 302 → 持平，eGFR 28 mL/min',
            '',
            '【关注点】',
            '1. 双肺弥漫渗出，今日复查 CT 评估治疗反应',
            '2. mNGS 报告肺克 + PCP + CMV 三重感染，确认抗感染方案覆盖',
            '3. 凝血 D-二聚体 1.64↑，关注血栓风险',
            '',
            '【用药建议】',
            '继续：复方磺胺甲噁唑 0.96g q12h（PCP 一线）',
            '调整：万古霉素剂量已审方建议调至 1g q24h（待医师确认）',
            '加用：美罗培南 1g q12h iv（覆盖 mNGS 检出的肺炎克雷伯菌）',
            '',
            '【生成报告】 药学查房记录已归档。',
        ].join('\n'),
    },
    'TDM 解读 & 个体化推荐': {
        title: 'TDM 浓度解读（万古霉素谷浓度）',
        riskLevel: 'medium',
        output: [
            '【AI TDM 解读】启动…',
            '> 接收 TDM 实验室结果：万古霉素谷浓度 8.2 mg/L（2026-05-19 06:00 采血）',
            '> 调用 PK/PD 模型：基于患者 eGFR 28、体重 66kg、Vd 0.7 L/kg',
            '',
            '【解读】',
            '当前谷浓度 8.2 mg/L 略低于治疗窗（目标 10-15 mg/L）',
            '推测原因：CRRT 透析清除增加',
            '',
            '【建议】',
            '剂量增加至 1.25g q24h，并在 24h 后复测谷浓度',
            '继续监测肾功能',
            '',
            '【执行完成】 TDM 解读报告已生成。',
        ].join('\n'),
    },
    '药学监护': {
        title: '高危用药监护（万古霉素+呋塞米）',
        riskLevel: 'high',
        output: [
            '【AI 用药监护】启动…',
            '> 监测 5 项风险维度：剂量 / DDI / 过敏 / 肝肾毒性 / 治疗效应',
            '',
            '【发现 3 条风险点】',
            '1. 万古霉素 + 呋塞米 — 肾毒性叠加（中危）',
            '2. 万古霉素 + 他克莫司 — CNI 浓度波动监测',
            '3. PCT 1.55 ng/mL，提示细菌感染未完全控制',
            '',
            '【建议跟踪】每 48h 复查肾功能 + TDM 谷浓度',
            '',
            '【执行完成】 监护任务已派单至病区。',
        ].join('\n'),
    },
};
function pickOutput(agentName) {
    return mockAgentOutputs[agentName] ?? {
        title: `${agentName} 执行完成`,
        riskLevel: 'low',
        output: [
            `【${agentName}】启动…`,
            '> 加载患者上下文数据',
            '> 调用大模型推理',
            '> 生成结构化输出',
            '',
            '执行完成，结构化报告已生成。',
            '本智能体 mock 输出，实际产品中由后端 AI 引擎实时返回。',
        ].join('\n'),
    };
}
function timeAgo(s) {
    const ms = Date.now() - new Date(s).getTime();
    const mins = Math.floor(ms / 60000);
    if (mins < 1)
        return '刚刚';
    if (mins < 60)
        return `${mins} 分钟前`;
    if (mins < 1440)
        return `${Math.floor(mins / 60)} 小时前`;
    return `${Math.floor(mins / 1440)} 天前`;
}
export default function PatientDetail() {
    const { id } = useParams();
    const navigate = useNavigate();
    const patient = patients.find((p) => p.id === Number(id)) ?? patients[0];
    const allRuns = useMemo(() => runsByPatient(patient.id).sort((a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime()), [patient.id]);
    const [view, setView] = useState('archive');
    const [statusTab, setStatusTab] = useState('all');
    const [reportView, setReportView] = useState('cards');
    const [expandedRun, setExpandedRun] = useState(null);
    const [runningRuns, setRunningRuns] = useState([]);
    const [drawerRunId, setDrawerRunId] = useState(null);
    const [modalRunId, setModalRunId] = useState(null);
    const intervalsRef = useRef({});
    // 药师决策记录：runId → 决策详情。当决策发生时，对应报告状态会更新
    const [decisions, setDecisions] = useState({});
    const applyDecision = (runId, action) => {
        setDecisions((prev) => ({
            ...prev,
            [runId]: { action, at: new Date().toISOString(), by: '张药师' },
        }));
    };
    // 启动一批智能体（页内执行 + 切换到报告视图）
    const startBatch = (agentIds) => {
        const now = Date.now();
        const newRuns = agentIds.map((aid, i) => {
            const a = agents.find((x) => x.id === aid);
            const tmpl = pickOutput(a.name);
            return {
                id: -(now + i),
                agentId: aid,
                agentName: a.name,
                agentCategory: a.category,
                startedAt: new Date().toISOString(),
                status: 'running',
                progress: 0,
                output: '',
                fullOutput: tmpl.output,
                title: tmpl.title,
                summary: tmpl.output.split('\n').filter((l) => l.trim() && !l.startsWith('【') && !l.startsWith('>'))[0] ?? '',
                riskLevel: tmpl.riskLevel,
            };
        });
        setRunningRuns((prev) => [...newRuns, ...prev]);
        setView('reports');
        setStatusTab('all');
        // 启动打字机模拟
        newRuns.forEach((r, idx) => {
            // 每个 agent 错开 200ms 启动，避免同时刷屏
            setTimeout(() => simulateTyping(r.id), idx * 200);
        });
    };
    const simulateTyping = (runId) => {
        intervalsRef.current[runId] = setInterval(() => {
            setRunningRuns((prev) => {
                const target = prev.find((r) => r.id === runId);
                if (!target || target.status === 'done') {
                    clearInterval(intervalsRef.current[runId]);
                    delete intervalsRef.current[runId];
                    return prev;
                }
                const step = Math.floor(Math.random() * 6) + 2; // 2-7 字符/帧
                const nextIdx = Math.min(target.output.length + step, target.fullOutput.length);
                const done = nextIdx >= target.fullOutput.length;
                return prev.map((r) => r.id !== runId ? r : ({
                    ...r,
                    output: r.fullOutput.slice(0, nextIdx),
                    progress: Math.round((nextIdx / r.fullOutput.length) * 100),
                    status: done ? 'done' : 'running',
                }));
            });
        }, 60);
    };
    useEffect(() => {
        return () => {
            Object.values(intervalsRef.current).forEach((id) => clearInterval(id));
        };
    }, []);
    const drawerRun = runningRuns.find((r) => r.id === drawerRunId);
    const modalRun = runningRuns.find((r) => r.id === modalRunId);
    const archiveScrollRef = useRef(null);
    const [activeArchive] = useSectionSpy(archiveScrollRef, 'sec-basic', `${patient.id}-${view}`);
    // 把运行中的 runs 合并进时间倒序展示（运行中的总在最前）+ 应用药师决策
    const allDisplayRuns = useMemo(() => {
        const running = runningRuns.map((r) => ({
            id: r.id,
            patientId: patient.id,
            agentId: r.agentId,
            agentName: r.agentName,
            agentCategory: r.agentCategory,
            stage: 'inpatient',
            riskLevel: r.riskLevel ?? 'low',
            status: r.status === 'done' ? 'attention' : 'pending', // 完成后默认进"需处理"
            recordedAt: r.startedAt,
            title: r.status === 'done' ? (r.title ?? r.agentName) : `${r.agentName} 执行中…`,
            summary: r.output ? r.output.split('\n').slice(-1)[0] : '正在初始化…',
        }));
        // 合并 + 应用决策覆盖
        return [...running, ...allRuns].map((r) => {
            const d = decisions[r.id];
            if (!d)
                return r;
            const status = d.action === 'reject' ? 'failed' : 'success';
            return {
                ...r,
                status,
                reviewerName: d.by,
                reviewedAt: d.at,
            };
        });
    }, [runningRuns, allRuns, patient.id, decisions]);
    // 注意: 上半「待审任务」用 allDisplayRuns 全量，下半「AI 报告记录」内部按 statusTab 过滤
    // 这样切换下半的 tab 时上半不会跟着变
    const filteredRuns = allDisplayRuns;
    const counts = {
        all: allDisplayRuns.length,
        attention: allDisplayRuns.filter((r) => r.status === 'attention').length,
        pending: allDisplayRuns.filter((r) => r.status === 'pending').length,
        success: allDisplayRuns.filter((r) => r.status === 'success').length,
    };
    // 点击 AI 生成的报告（无论 running 还是 done），都打开抽屉看 Word 预览
    // 历史 run（非本次生成）保持卡片展开行为
    const onClickReportCard = (run) => {
        const rr = runningRuns.find((x) => x.id === run.id);
        if (rr) {
            setDrawerRunId(rr.id);
        }
        else {
            setExpandedRun(expandedRun === run.id ? null : run.id);
        }
    };
    // 推荐执行的智能体（住院期间 P0/P1）
    const recommendedAgents = agents
        .filter((a) => a.stages.includes('inpatient'))
        .filter((a) => a.status === 'active' || a.status === 'canary')
        .sort((a, b) => (a.priority === 'P0' ? 0 : 1) - (b.priority === 'P0' ? 0 : 1))
        .slice(0, 6);
    return (_jsxs("div", { style: {
            margin: -24, height: 'calc(100vh - 52px)',
            display: 'flex', flexDirection: 'column',
            background: '#ffffff',
        }, children: [_jsxs("div", { style: {
                    flexShrink: 0, padding: '10px 20px',
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16,
                    background: '#ffffff',
                    boxShadow: '0 1px 0 rgba(15,23,42,0.04)',
                }, children: [_jsxs(Space, { size: 12, children: [_jsx(Button, { type: "text", icon: _jsx(ArrowLeftOutlined, {}), onClick: () => navigate(-1) }), _jsx(Avatar, { size: 36, style: {
                                    background: patient.gender === 'male'
                                        ? 'linear-gradient(135deg, #2563eb, #3b82f6)'
                                        : 'linear-gradient(135deg, #be185d, #ec4899)',
                                    fontSize: 14, fontWeight: 600,
                                }, children: patient.name.charAt(0) }), _jsxs("div", { style: { lineHeight: 1.3 }, children: [_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 8 }, children: [_jsx("h2", { style: { margin: 0, fontSize: 15, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }, children: patient.name }), _jsxs("span", { style: { fontSize: 11, color: '#71717a' }, children: [patient.gender === 'male' ? '男' : '女', " \u00B7 ", patient.age, "\u5C81"] }), _jsx(RiskBadge, { level: patient.riskLevel }), patient.aiAlerts > 0 && _jsxs(StatusPill, { tone: "warning", dot: true, children: [patient.aiAlerts, " AI \u9884\u8B66"] })] }), _jsxs("div", { style: { display: 'flex', gap: 10, fontSize: 11, color: '#71717a', marginTop: 2 }, children: [_jsxs("span", { style: { fontFamily: "'JetBrains Mono'" }, children: [patient.bedNo, " \u00B7 MRN ", patient.mrn] }), _jsx("span", { style: { color: '#d4d4d8' }, children: "\u00B7" }), _jsx("span", { children: patient.deptName }), _jsx("span", { style: { color: '#d4d4d8' }, children: "\u00B7" }), _jsxs("span", { children: ["\u4E3B\u6CBB ", _jsx("strong", { style: { color: '#3f3f46' }, children: patient.attendingPhysician })] }), _jsx("span", { style: { color: '#d4d4d8' }, children: "\u00B7" }), _jsxs("span", { children: ["D", patient.lengthOfStayDays] }), _jsx("span", { style: { color: '#d4d4d8' }, children: "\u00B7" }), _jsx("span", { style: { color: '#dc2626', fontWeight: 500 }, children: patient.primaryDiagnosis })] })] })] }), _jsxs(Space, { size: 6, children: [_jsx("div", { style: {
                                    display: 'inline-flex', padding: 3, borderRadius: 8,
                                    background: '#f1f5f9', gap: 2,
                                }, children: ['archive', 'reports'].map((v) => {
                                    const active = view === v;
                                    const isReports = v === 'reports';
                                    return (_jsx("button", { onClick: () => setView(v), style: {
                                            padding: '6px 16px', borderRadius: 6, border: 'none', cursor: 'pointer',
                                            fontSize: 13, fontWeight: active ? 600 : 500,
                                            background: active ? '#ffffff' : 'transparent',
                                            color: active ? '#0f172a' : '#71717a',
                                            boxShadow: active ? '0 1px 2px rgba(15,23,42,0.06), 0 0 0 1px rgba(15,23,42,0.04)' : 'none',
                                            display: 'inline-flex', alignItems: 'center', gap: 6,
                                            transition: 'all 120ms',
                                        }, children: isReports
                                            ? _jsxs(_Fragment, { children: [_jsx(FileTextOutlined, { style: { fontSize: 13 } }), " AI \u62A5\u544A ", _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: counts.attention > 0 && !active ? '#dc2626' : (active ? '#2563eb' : '#a1a1aa') }, children: counts.all })] })
                                            : _jsx(_Fragment, { children: "\u60A3\u8005\u6863\u6848" }) }, v));
                                }) }), _jsx(Button, { size: "small", icon: _jsx(DownloadOutlined, {}), children: "\u5BFC\u51FA" })] })] }), _jsxs("div", { style: { flex: 1, display: 'flex', overflow: 'hidden', background: '#f8fafc' }, children: [_jsx("div", { style: {
                            flex: 1, minWidth: 0, position: 'relative', overflow: 'hidden',
                            display: 'flex', flexDirection: 'column',
                        }, children: view === 'reports' ? (_jsx(ReportsView, { runs: filteredRuns, counts: counts, statusTab: statusTab, setStatusTab: setStatusTab, expandedRun: expandedRun, viewMode: reportView, setViewMode: setReportView, navigate: navigate, runningRuns: runningRuns, onClickCard: onClickReportCard, onDecision: applyDecision })) : (_jsxs(_Fragment, { children: [_jsx(ArchiveView, { patient: patient, scrollRef: archiveScrollRef }), _jsx(SectionNav, { sections: archiveSections, scrollRef: archiveScrollRef, activeId: activeArchive })] })) }), _jsx(SidePanel, { patient: patient, recommendedAgents: recommendedAgents, onViewArchive: () => setView('archive'), onStartBatch: startBatch })] }), _jsx(Drawer, { open: drawerRunId !== null, onClose: () => setDrawerRunId(null), width: 720, styles: { body: { padding: 0, background: '#e5e7eb' } }, title: drawerRun && (_jsxs(Space, { children: [drawerRun.status === 'running'
                            ? _jsx(LoadingOutlined, { spin: true, style: { color: '#2563eb' } })
                            : _jsx(CheckCircleFilled, { style: { color: '#15803d' } }), _jsx("span", { style: { fontWeight: 600 }, children: drawerRun.agentName }), _jsx("span", { style: { fontSize: 12, color: '#71717a' }, children: drawerRun.agentCategory }), drawerRun.status === 'running' && (_jsxs("span", { style: { marginLeft: 8, fontFamily: "'JetBrains Mono'", fontSize: 12, color: '#2563eb' }, children: [drawerRun.progress, "%"] }))] })), children: drawerRun && (drawerRun.status === 'running'
                    ? _jsx(RunningStream, { run: drawerRun })
                    : _jsx(WordReportPreview, { run: drawerRun, patient: patient })) }), _jsx(Modal, { open: modalRunId !== null, onCancel: () => setModalRunId(null), width: 760, title: modalRun && (_jsxs(Space, { children: [_jsx(CheckCircleFilled, { style: { color: '#15803d' } }), _jsx("span", { children: modalRun.title ?? modalRun.agentName })] })), footer: _jsxs(Space, { children: [_jsx(Button, { onClick: () => setModalRunId(null), children: "\u5173\u95ED" }), _jsx(Button, { children: "\u9000\u6539" }), _jsx(Button, { danger: true, children: "\u9A73\u56DE" }), _jsx(Button, { type: "primary", icon: _jsx(CheckOutlined, {}), children: "\u901A\u8FC7" })] }), children: modalRun && (_jsxs("div", { children: [_jsxs("div", { style: {
                                padding: '8px 12px', background: '#fafaf9', borderRadius: 6,
                                fontSize: 11, color: '#71717a', marginBottom: 12,
                                display: 'flex', justifyContent: 'space-between',
                            }, children: [_jsxs("span", { children: ["\u6765\u6E90 ", _jsx("strong", { style: { color: '#3f3f46' }, children: modalRun.agentName })] }), _jsxs("span", { children: ["\u751F\u6210\u65F6\u95F4 ", fmtDate(modalRun.startedAt)] })] }), _jsx("div", { style: {
                                fontFamily: "'JetBrains Mono', monospace", fontSize: 12,
                                color: '#0f172a', lineHeight: 1.75, whiteSpace: 'pre-wrap',
                                padding: 14, background: '#ffffff',
                                border: '1px solid rgba(15,23,42,0.06)', borderRadius: 8,
                                maxHeight: 520, overflowY: 'auto',
                            }, children: modalRun.fullOutput })] })) })] }));
}
/* ─── 左主区：上=待审任务  下=AI 报告记录 ─── */
function ReportsView({ runs, counts, statusTab, setStatusTab, expandedRun, viewMode, setViewMode, navigate, runningRuns, onClickCard, onDecision, }) {
    // 待审：需处理 + 待审
    const pendingTasks = runs.filter((r) => r.status === 'attention' || r.status === 'pending');
    // 历史：已确认 / 失败
    const archivedReports = runs.filter((r) => r.status === 'success' || r.status === 'failed');
    // statusTab 应用在历史区
    const filteredArchive = (() => {
        if (statusTab === 'all')
            return archivedReports;
        if (statusTab === 'success')
            return archivedReports.filter((r) => r.status === 'success');
        return archivedReports;
    })();
    return (_jsxs("div", { style: { flex: 1, overflowY: 'auto', padding: '12px 16px 16px', scrollbarGutter: 'stable' }, children: [_jsxs("div", { style: { marginBottom: 18 }, children: [_jsx("div", { style: {
                            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                            marginBottom: 8,
                        }, children: _jsxs("div", { style: { display: 'flex', alignItems: 'baseline', gap: 8 }, children: [_jsxs("span", { style: { fontSize: 13, fontWeight: 600, color: '#09090b' }, children: [_jsx(ExclamationCircleFilled, { style: { color: counts.attention > 0 ? '#dc2626' : '#a1a1aa', marginRight: 6 } }), "\u5F85\u5BA1\u4EFB\u52A1"] }), _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 12, color: counts.attention > 0 ? '#dc2626' : '#71717a' }, children: pendingTasks.length }), _jsx("span", { style: { fontSize: 11, color: '#a1a1aa', marginLeft: 4 }, children: "\u9700\u8981\u836F\u5E08\u51B3\u7B56" })] }) }), pendingTasks.length === 0 ? (_jsxs("div", { style: { padding: 24, textAlign: 'center', background: '#f0fdf4', borderRadius: 8, color: '#15803d', fontSize: 12 }, children: [_jsx(CheckCircleFilled, { style: { marginRight: 6 } }), "\u5F53\u524D\u6CA1\u6709\u5F85\u5BA1\u4EFB\u52A1"] })) : (_jsx(PendingTasksTable, { runs: pendingTasks, runningRuns: runningRuns, onDecision: onDecision, onClickCard: onClickCard }))] }), _jsxs("div", { children: [_jsxs("div", { style: {
                            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                            marginBottom: 8,
                        }, children: [_jsxs("div", { style: { display: 'flex', alignItems: 'baseline', gap: 8 }, children: [_jsxs("span", { style: { fontSize: 13, fontWeight: 600, color: '#09090b' }, children: [_jsx(FileTextOutlined, { style: { color: '#71717a', marginRight: 6 } }), "AI \u62A5\u544A\u8BB0\u5F55"] }), _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 12, color: '#71717a' }, children: archivedReports.length }), _jsx("span", { style: { fontSize: 11, color: '#a1a1aa', marginLeft: 4 }, children: "\u5386\u53F2\u8F93\u51FA\uFF0C\u53C2\u8003\u7528" })] }), _jsxs(Space, { size: 6, children: [_jsx(Tabs, { size: "small", activeKey: statusTab, onChange: setStatusTab, tabBarStyle: { margin: 0 }, items: [
                                            { key: 'all', label: _jsx("span", { children: "\u5168\u90E8" }) },
                                            { key: 'success', label: _jsx("span", { children: "\u5DF2\u786E\u8BA4" }) },
                                        ] }), _jsx(Segmented, { size: "small", value: viewMode, onChange: (v) => setViewMode(v), options: [
                                            { value: 'cards', icon: _jsx(AppstoreOutlined, {}) },
                                            { value: 'list', icon: _jsx(UnorderedListOutlined, {}) },
                                        ] })] })] }), filteredArchive.length === 0 ? (_jsx("div", { style: { padding: 24, textAlign: 'center', color: '#a1a1aa', fontSize: 12 }, children: "\u6682\u65E0" })) : viewMode === 'cards' ? (filteredArchive.map((r) => {
                        const running = runningRuns.find((x) => x.id === r.id);
                        return (_jsx(ReportCard, { run: r, running: running, expanded: expandedRun === r.id, onClick: () => onClickCard(r) }, r.id));
                    })) : (_jsx(ReportListTable, { runs: filteredArchive, navigate: navigate }))] })] }));
}
/* 待审任务表格 - 必须显示决策按钮 */
function PendingTasksTable({ runs, runningRuns, onDecision, onClickCard }) {
    return (_jsx("div", { style: { background: '#ffffff', borderRadius: 8, boxShadow: '0 0 0 1px rgba(15,23,42,0.04)', overflow: 'hidden' }, children: _jsxs("table", { className: "his-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { style: { width: 72 }, children: "\u98CE\u9669" }), _jsx("th", { children: "\u4E1A\u52A1\u5BF9\u8C61 / AI \u8BC4\u4F30" }), _jsx("th", { style: { width: 140 }, children: "\u6765\u6E90\u667A\u80FD\u4F53" }), _jsx("th", { style: { width: 100 }, children: "\u65F6\u95F4" }), _jsx("th", { style: { width: 220, textAlign: 'right' }, children: "\u51B3\u7B56" })] }) }), _jsx("tbody", { children: runs.map((r) => {
                        const running = runningRuns.find((x) => x.id === r.id);
                        const isRunning = running?.status === 'running';
                        return (_jsxs("tr", { style: { cursor: 'pointer' }, onClick: () => onClickCard(r), children: [_jsx("td", { style: { whiteSpace: 'nowrap' }, children: _jsx(RiskBadge, { level: r.riskLevel }) }), _jsxs("td", { children: [_jsxs("div", { style: { fontWeight: 500, color: '#0f172a' }, children: [r.title, isRunning && running && (_jsxs("span", { style: { marginLeft: 8, fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#2563eb' }, children: [running.progress, "%"] }))] }), _jsx("div", { style: { fontSize: 10, color: '#71717a', marginTop: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 500 }, children: isRunning ? '正在生成评估…' : r.summary })] }), _jsxs("td", { children: [_jsx("div", { style: { fontSize: 12 }, children: r.agentName }), _jsx("div", { style: { fontSize: 10, color: '#a1a1aa' }, children: r.agentCategory })] }), _jsx("td", { className: "mono", style: { color: '#71717a', whiteSpace: 'nowrap' }, children: fmtDate(r.recordedAt) }), _jsx("td", { style: { textAlign: 'right', whiteSpace: 'nowrap' }, children: isRunning ? (_jsx("span", { style: { fontSize: 11, color: '#a1a1aa' }, children: "\u751F\u6210\u4E2D\u2026" })) : (_jsxs(Space, { size: 4, children: [_jsx(Button, { size: "small", type: "primary", onClick: (e) => { e.stopPropagation(); onDecision(r.id, 'approve'); }, children: "\u901A\u8FC7" }), _jsx(Button, { size: "small", onClick: (e) => { e.stopPropagation(); onDecision(r.id, 'revise'); }, children: "\u9000\u6539" }), _jsx(Button, { size: "small", danger: true, onClick: (e) => { e.stopPropagation(); onDecision(r.id, 'reject'); }, children: "\u9A73\u56DE" })] })) })] }, r.id));
                    }) })] }) }));
}
function ReportListTable({ runs, navigate }) {
    return (_jsx("div", { style: { background: '#ffffff', borderRadius: 8, boxShadow: '0 0 0 1px rgba(15,23,42,0.04)', overflow: 'hidden' }, children: _jsxs("table", { className: "his-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { style: { width: 86 }, children: "\u72B6\u6001" }), _jsx("th", { style: { width: 72 }, children: "\u98CE\u9669" }), _jsx("th", { children: "\u6807\u9898" }), _jsx("th", { style: { width: 140 }, children: "\u667A\u80FD\u4F53" }), _jsx("th", { style: { width: 100 }, children: "\u65F6\u95F4" }), _jsx("th", { style: { width: 90 }, children: "\u5BA1\u6838\u4EBA" }), _jsx("th", { style: { width: 200, textAlign: 'right' }, children: "\u64CD\u4F5C" })] }) }), _jsx("tbody", { children: runs.map((r) => {
                        const sc = statusConf[r.status];
                        const needAction = r.status === 'attention' || r.status === 'pending';
                        return (_jsxs("tr", { children: [_jsx("td", { style: { whiteSpace: 'nowrap' }, children: _jsxs("span", { style: { display: 'inline-flex', alignItems: 'center', gap: 4, color: sc.color, fontSize: 11 }, children: [sc.icon, _jsx("span", { children: sc.label })] }) }), _jsx("td", { style: { whiteSpace: 'nowrap' }, children: _jsx(RiskBadge, { level: r.riskLevel }) }), _jsxs("td", { children: [_jsx("div", { style: { fontWeight: 500, color: '#0f172a' }, children: r.title }), _jsx("div", { style: { fontSize: 10, color: '#71717a', marginTop: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 400 }, children: r.summary })] }), _jsxs("td", { children: [_jsx("div", { style: { fontSize: 12 }, children: r.agentName }), _jsx("div", { style: { fontSize: 10, color: '#a1a1aa' }, children: r.agentCategory })] }), _jsx("td", { className: "mono", style: { color: '#71717a', whiteSpace: 'nowrap' }, children: fmtDate(r.recordedAt) }), _jsx("td", { style: { color: r.reviewerName ? '#15803d' : '#cbd5e1', whiteSpace: 'nowrap' }, children: r.reviewerName ?? '—' }), _jsx("td", { style: { textAlign: 'right', whiteSpace: 'nowrap' }, children: needAction ? (_jsxs(Space, { size: 4, children: [_jsx(Button, { size: "small", type: "primary", onClick: (e) => { e.stopPropagation(); }, children: "\u901A\u8FC7" }), _jsx(Button, { size: "small", onClick: (e) => { e.stopPropagation(); }, children: "\u9000\u6539" }), _jsx(Button, { size: "small", danger: true, onClick: (e) => { e.stopPropagation(); }, children: "\u9A73\u56DE" })] })) : (_jsx("a", { onClick: () => navigate(r.title.includes('万古霉素') ? '/prescription-review/5001' : '#'), style: { color: '#2563eb' }, children: "\u67E5\u770B" })) })] }, r.id));
                    }) })] }) }));
}
/* ─── 报告卡片 ─── */
function ReportCard({ run, running, expanded, onClick }) {
    const isRunning = running?.status === 'running';
    const sc = isRunning
        ? { icon: null, color: '#2563eb', label: '执行中', tone: 'info' }
        : statusConf[run.status];
    return (_jsxs("div", { style: {
            background: isRunning ? '#eff6ff' : '#ffffff',
            borderRadius: 8, marginBottom: 8,
            boxShadow: isRunning
                ? '0 0 0 1px #2563eb, 0 4px 12px -6px rgba(37,99,235,0.20)'
                : '0 0 0 1px rgba(15,23,42,0.04)',
            overflow: 'hidden',
            transition: 'box-shadow 120ms',
        }, children: [_jsxs("div", { onClick: onClick, style: {
                    padding: '12px 14px', cursor: 'pointer',
                    display: 'flex', alignItems: 'flex-start', gap: 10,
                }, children: [sc.icon && _jsx("span", { style: { color: sc.color, fontSize: 16, marginTop: 2, flexShrink: 0 }, children: sc.icon }), _jsxs("div", { style: { flex: 1, minWidth: 0 }, children: [_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3, flexWrap: 'wrap' }, children: [_jsx("span", { style: { fontSize: 14, fontWeight: 600, color: '#0f172a' }, children: run.title }), _jsx(RiskBadge, { level: run.riskLevel }), _jsx(StatusPill, { tone: sc.tone, children: sc.label }), isRunning && running && (_jsxs("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#2563eb', marginLeft: 'auto', fontWeight: 600 }, children: [running.progress, "%"] }))] }), isRunning && running && (_jsx("div", { style: { height: 3, background: '#dbeafe', borderRadius: 2, overflow: 'hidden', marginBottom: 6 }, children: _jsx("div", { style: { width: `${running.progress}%`, height: '100%', background: '#2563eb', transition: 'width 120ms' } }) })), _jsx("div", { style: {
                                    fontSize: 12, color: '#3f3f46', lineHeight: 1.55, marginBottom: 6,
                                }, children: isRunning ? `${run.agentName} 正在生成报告…点击查看进度` : run.summary }), _jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11, color: '#71717a' }, children: [_jsxs(Space, { size: 4, children: [_jsx(FileTextOutlined, { style: { fontSize: 10 } }), _jsx("span", { children: run.agentName }), _jsx("span", { style: { color: '#d4d4d8' }, children: "\u00B7" }), _jsx("span", { children: run.agentCategory })] }), _jsxs(Space, { size: 4, children: [_jsx(ClockCircleOutlined, { style: { fontSize: 10 } }), _jsx(Tooltip, { title: fmtDate(run.recordedAt), children: _jsx("span", { children: timeAgo(run.recordedAt) }) }), run.reviewerName && (_jsxs(_Fragment, { children: [_jsx("span", { style: { color: '#d4d4d8' }, children: "\u00B7" }), _jsxs("span", { style: { color: '#15803d' }, children: [run.reviewerName, " \u5DF2\u786E\u8BA4"] })] }))] })] })] }), _jsx(RightOutlined, { style: {
                            fontSize: 10, color: '#a1a1aa', marginTop: 6,
                            transform: expanded ? 'rotate(90deg)' : 'none', transition: 'transform 120ms',
                        } })] }), expanded && (_jsxs("div", { style: {
                    padding: '12px 14px 14px', borderTop: '1px solid rgba(15,23,42,0.04)',
                    background: '#fafaf9',
                }, children: [_jsxs("div", { style: { marginBottom: 10 }, children: [_jsx("div", { style: { fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 4 }, children: "AI \u8BC4\u4F30" }), _jsx("div", { style: { fontSize: 12, color: '#0f172a', lineHeight: 1.7 }, children: run.summary })] }), run.status === 'attention' && (_jsxs(Space, { size: 6, children: [_jsx(Button, { size: "small", type: "primary", icon: _jsx(CheckOutlined, {}), children: "\u901A\u8FC7" }), _jsx(Button, { size: "small", icon: _jsx(RollbackOutlined, {}), children: "\u9000\u6539" }), _jsx(Button, { size: "small", danger: true, icon: _jsx(StopOutlined, {}), children: "\u9A73\u56DE" }), _jsx(Button, { size: "small", type: "link", children: "\u67E5\u770B\u5B8C\u6574\u5BA1\u65B9" })] })), run.status === 'pending' && (_jsxs(Space, { size: 6, children: [_jsx(Button, { size: "small", type: "primary", children: "\u5BA1\u6838\u786E\u8BA4" }), _jsx(Button, { size: "small", type: "link", children: "\u67E5\u770B\u8BE6\u60C5" })] })), run.status === 'success' && run.reviewerName && (_jsxs("div", { style: { fontSize: 11, color: '#71717a' }, children: ["\u5DF2\u4E8E ", fmtDate(run.reviewedAt), " \u7531 ", _jsx("strong", { children: run.reviewerName }), " \u786E\u8BA4"] }))] }))] }));
}
/* ─── 左主区（档案视图）─── */
function ArchiveView({ patient, scrollRef }) {
    // 计算住院日历：D1 = 入院日，...DN = 当前日
    const admissionDate = new Date(patient.admittedAt);
    const totalDays = Math.max(1, patient.lengthOfStayDays);
    const days = Array.from({ length: totalDays }, (_, i) => {
        const d = new Date(admissionDate);
        d.setDate(admissionDate.getDate() + i);
        const dateStr = d.toISOString().slice(0, 10);
        return { day: i + 1, date: dateStr, label: `${d.getMonth() + 1}/${d.getDate()}` };
    });
    const [selectedDay, setSelectedDay] = useState('all');
    const dayDate = selectedDay !== 'all' ? days[selectedDay - 1]?.date : null;
    // 按日期过滤辅助函数
    const onDay = (iso) => {
        if (!iso || !dayDate)
            return false;
        return iso.startsWith(dayDate);
    };
    // 过滤时变化的"动态数据"
    const filteredMeds = selectedDay === 'all'
        ? (patient.medications ?? []).filter((m) => !m.stoppedAt)
        : (patient.medications ?? []).filter((m) => {
            const started = m.startedAt?.slice(0, 10);
            const stopped = m.stoppedAt?.slice(0, 10);
            // 当天有效：开始 <= dayDate <= stop (或仍在用)
            return started <= dayDate && (!stopped || stopped >= dayDate);
        });
    const filteredLabs = selectedDay === 'all' ? (patient.labResults ?? []) : (patient.labResults ?? []).filter((p) => onDay(p.measuredAt));
    const filteredMicro = selectedDay === 'all' ? (patient.microbiology ?? []) : (patient.microbiology ?? []).filter((m) => onDay(m.collectedAt));
    const filteredImaging = selectedDay === 'all' ? (patient.imagings ?? []) : (patient.imagings ?? []).filter((img) => onDay(img.examinedAt));
    const filteredNotes = selectedDay === 'all' ? (patient.progressNotes ?? []) : (patient.progressNotes ?? []).filter((n) => n.date === dayDate);
    const filteredIO = selectedDay === 'all' ? (patient.intakeOutput ?? []) : (patient.intakeOutput ?? []).filter((io) => io.date === dayDate);
    return (_jsxs("div", { ref: scrollRef, style: {
            flex: 1, overflowY: 'auto',
            padding: '10px 14px 60vh 14px', // bottom padding 让最后几节也能滚到顶部
            scrollbarGutter: 'stable',
        }, children: [_jsxs("div", { style: {
                    marginBottom: 10,
                    display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap',
                }, children: [_jsx("button", { onClick: () => setSelectedDay('all'), style: dayChip(selectedDay === 'all'), children: "\u5168\u90E8" }), days.map((d) => (_jsxs("button", { onClick: () => setSelectedDay(d.day), style: dayChip(selectedDay === d.day), children: [_jsxs("span", { style: { fontWeight: 600 }, children: ["D", d.day] }), _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 10, marginLeft: 4, color: selectedDay === d.day ? '#ffffff' : '#71717a' }, children: d.label })] }, d.day))), selectedDay !== 'all' && (_jsxs("span", { style: { marginLeft: 8, fontSize: 11, color: '#71717a' }, children: ["\u9009\u4E2D ", _jsx("strong", { style: { color: '#0f172a', fontFamily: "'JetBrains Mono'" }, children: dayDate })] }))] }), _jsx(HisBox, { id: "sec-basic", source: "HIS", title: "\u75C5\u6848\u9996\u9875 / \u5165\u9662\u4FE1\u606F", children: _jsx(HisGrid, { items: [
                        { k: '姓名', v: `${patient.name} (${patient.gender === 'male' ? '男' : '女'})`, bold: true },
                        { k: '年龄', v: `${patient.age} 岁` },
                        { k: '病案号', v: patient.mrn },
                        { k: '住院号', v: patient.hzNo ?? '—' },
                        { k: '床位', v: patient.bedNo },
                        { k: '科室', v: patient.deptName },
                        { k: '主治', v: patient.attendingPhysician ?? '—' },
                        { k: '住院医师', v: patient.resident ?? '—' },
                        { k: '入院日期', v: `${patient.admittedAt.substring(0, 10)} · D${patient.lengthOfStayDays}` },
                        { k: '入院途径', v: patient.admissionRoute ?? '—' },
                        { k: '医保', v: patient.insuranceType ?? '—' },
                        { k: '紧急联系', v: patient.emergencyContact ? `${patient.emergencyContact.name} (${patient.emergencyContact.relation}) ${patient.emergencyContact.phone}` : '—', span: 2 },
                    ] }) }), patient.vitals && (_jsx(HisBox, { id: "sec-vitals", source: ['HIS', '护理'], title: "\u5165\u9662\u4F53\u5F81", children: _jsx(HisGrid, { cols: 3, items: [
                        { k: '体温 T', v: patient.vitals.t != null ? `${patient.vitals.t} °C` : '—', danger: (patient.vitals.t ?? 0) > 37.3 },
                        { k: '脉搏 P', v: patient.vitals.p != null ? `${patient.vitals.p} bpm` : '—' },
                        { k: '呼吸 R', v: patient.vitals.r != null ? `${patient.vitals.r} /min` : '—' },
                        { k: '血压 BP', v: patient.vitals.bpSys && patient.vitals.bpDia ? `${patient.vitals.bpSys}/${patient.vitals.bpDia} mmHg` : '—', warn: (patient.vitals.bpSys ?? 0) > 140 },
                        { k: '血氧', v: patient.vitals.spo2 != null ? `${patient.vitals.spo2}%` : '—', danger: (patient.vitals.spo2 ?? 100) < 92 },
                        { k: 'BMI', v: patient.vitals.bmi != null ? `${patient.vitals.bmi}` : '—' },
                    ] }) })), (patient.chiefComplaint || (patient.pastHistory ?? []).length > 0) && (_jsx(HisBox, { id: "sec-history", source: "EMR", title: "\u75C5\u53F2", children: _jsxs("div", { style: { padding: '6px 14px 10px', fontSize: 12, lineHeight: 1.75 }, children: [_jsx(BlockLine, { k: "\u4E3B\u8BC9", v: patient.chiefComplaint }), _jsx(BlockLine, { k: "\u73B0\u75C5\u53F2", v: patient.presentIllness }), _jsx(BlockLine, { k: "\u65E2\u5F80\u53F2", v: (patient.pastHistory ?? []).join('；') }), _jsx(BlockLine, { k: "\u624B\u672F\u5916\u4F24", v: (patient.surgicalHistory ?? []).join('；') }), _jsx(BlockLine, { k: "\u5BB6\u65CF\u53F2", v: patient.familyHistory }), _jsx(BlockLine, { k: "\u4E2A\u4EBA\u53F2", v: [patient.socialHistory?.smoking, patient.socialHistory?.drinking, patient.socialHistory?.occupation].filter(Boolean).join('；') })] }) })), (patient.allergyDetails ?? []).length > 0 && (_jsx(HisBox, { id: "sec-allergy", source: ['EMR', 'HIS'], title: "\u8FC7\u654F\u53F2", danger: true, children: _jsx("div", { style: { padding: '6px 14px 10px' }, children: patient.allergyDetails.map((a, i) => (_jsxs("div", { style: { fontSize: 12, color: '#dc2626', marginBottom: 4 }, children: [_jsx("strong", { children: a.substance }), _jsxs("span", { style: { color: '#71717a', marginLeft: 8 }, children: ["\u53CD\u5E94 ", a.reaction ?? '—', " \u00B7 \u4E25\u91CD\u5EA6 ", a.severity === 'severe' ? '重' : a.severity === 'moderate' ? '中' : '轻'] })] }, i))) }) })), (patient.currentDiagnoses ?? []).length > 0 && (_jsx(HisBox, { id: "sec-diagnosis", source: "HIS", title: "\u5F53\u524D\u8BCA\u65AD", children: _jsxs("table", { className: "his-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { style: { width: 40 }, children: "#" }), _jsx("th", { style: { width: 100 }, children: "ICD-10" }), _jsx("th", { children: "\u8BCA\u65AD\u540D\u79F0" }), _jsx("th", { style: { width: 60 }, children: "\u4E3B\u8BCA" })] }) }), _jsx("tbody", { children: patient.currentDiagnoses.map((d, i) => (_jsxs("tr", { children: [_jsx("td", { style: { textAlign: 'center', color: '#71717a' }, children: i + 1 }), _jsx("td", { className: "mono", children: d.code ?? '—' }), _jsx("td", { className: d.primary ? 'danger' : '', children: _jsx("strong", { children: d.name }) }), _jsx("td", { style: { textAlign: 'center' }, children: d.primary ? '✓' : '' })] }, i))) })] }) })), filteredMeds.length > 0 && (_jsx(HisBox, { id: "sec-meds", source: "HIS", title: selectedDay === 'all'
                    ? `当前医嘱（${filteredMeds.length}）`
                    : `D${selectedDay} 在用医嘱（${filteredMeds.length}）`, children: _jsxs("table", { className: "his-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { style: { width: 110 }, children: "\u836F\u54C1" }), _jsx("th", { style: { width: 60 }, children: "\u5242\u91CF" }), _jsx("th", { style: { width: 50 }, children: "\u9891\u6B21" }), _jsx("th", { style: { width: 60 }, children: "\u9014\u5F84" }), _jsx("th", { style: { width: 80 }, children: "\u8D77\u59CB" }), _jsx("th", { children: "\u76EE\u7684" })] }) }), _jsx("tbody", { children: filteredMeds.map((m, i) => (_jsxs("tr", { children: [_jsxs("td", { className: m.isHighRisk ? 'danger' : '', children: [_jsx("strong", { children: m.drug }), m.aiFlag === 'high' && _jsx("span", { style: { fontSize: 9, color: '#dc2626', marginLeft: 4 }, children: "\u25CF AI" })] }), _jsx("td", { className: "mono", children: m.dose }), _jsx("td", { className: "mono", children: m.freq }), _jsx("td", { className: "mono", children: m.route }), _jsx("td", { className: "mono", children: new Date(m.startedAt).toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' }) }), _jsx("td", { style: { color: '#71717a' }, children: m.purpose ?? '—' })] }, i))) })] }) })), filteredLabs.length > 0 && (_jsx("div", { id: "sec-labs", children: filteredLabs.map((panel, idx) => (_jsx(HisBox, { source: "LIS", title: `${panel.panel} · ${fmtDate(panel.measuredAt)}${panel.sampleType ? ' · ' + panel.sampleType : ''}`, children: _jsxs("table", { className: "his-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { style: { width: 130 }, children: "\u9879\u76EE" }), _jsx("th", { style: { width: 90 }, children: "\u7B80\u79F0" }), _jsx("th", { style: { width: 110 }, children: "\u7ED3\u679C" }), _jsx("th", { style: { width: 80 }, children: "\u5355\u4F4D" }), _jsx("th", { children: "\u53C2\u8003" })] }) }), _jsx("tbody", { children: panel.items.map((it, i) => (_jsxs("tr", { children: [_jsx("td", { children: it.name }), _jsx("td", { className: "mono", style: { color: '#71717a' }, children: it.shortName ?? '—' }), _jsxs("td", { className: it.flag === 'critical' ? 'danger mono' : it.flag === 'high' || it.flag === 'low' ? 'warn mono' : 'mono', children: [_jsx("strong", { children: it.value }), it.flag === 'high' && ' ↑', it.flag === 'low' && ' ↓', it.flag === 'critical' && ' ↓↓'] }), _jsx("td", { className: "mono", style: { color: '#71717a' }, children: it.unit }), _jsx("td", { className: "mono", style: { color: '#71717a' }, children: it.refLow != null && it.refHigh != null ? `${it.refLow}–${it.refHigh}` : it.refHigh != null ? `≤ ${it.refHigh}` : it.refLow != null ? `≥ ${it.refLow}` : '—' })] }, i))) })] }) }, idx))) })), filteredMicro.length > 0 && (_jsx(HisBox, { id: "sec-micro", source: ['LIS', 'Skill'], title: "\u5FAE\u751F\u7269 / \u75C5\u539F\u5B66", children: _jsxs("table", { className: "his-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { style: { width: 140 }, children: "\u6837\u672C" }), _jsx("th", { style: { width: 80 }, children: "\u65B9\u6CD5" }), _jsx("th", { style: { width: 90 }, children: "\u91C7\u96C6" }), _jsx("th", { children: "\u7ED3\u679C" })] }) }), _jsx("tbody", { children: filteredMicro.map((m, i) => (_jsxs("tr", { children: [_jsx("td", { children: _jsx("strong", { children: m.sample }) }), _jsx("td", { children: m.method ?? '—' }), _jsx("td", { className: "mono", children: new Date(m.collectedAt).toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' }) }), _jsx("td", { className: m.result.includes('阳性') || m.result.includes('检出') ? 'danger' : '', children: m.result })] }, i))) })] }) })), filteredImaging.length > 0 && (_jsx(HisBox, { id: "sec-imaging", source: "PACS", title: "\u5F71\u50CF / \u68C0\u67E5\u62A5\u544A", children: filteredImaging.map((img, i) => (_jsxs("div", { style: { padding: '8px 14px', borderBottom: i < filteredImaging.length - 1 ? '1px dashed #e2e8f0' : 'none' }, children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', marginBottom: 4 }, children: [_jsxs("strong", { style: { fontSize: 12 }, children: [img.type, " \u00B7 ", img.site] }), _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }, children: fmtDate(img.examinedAt) })] }), _jsx("div", { style: { fontSize: 11, color: '#3f3f46', lineHeight: 1.6 }, children: img.finding }), _jsxs("div", { style: { fontSize: 11, color: '#0f172a', marginTop: 4 }, children: [_jsx("span", { style: { color: '#71717a' }, children: "\u7ED3\u8BBA\u3000" }), _jsx("strong", { children: img.conclusion })] })] }, i))) })), filteredNotes.length > 0 && (_jsx(HisBox, { id: "sec-progress", source: "EMR", title: "\u75C5\u7A0B\u8BB0\u5F55", children: filteredNotes.map((n, i) => (_jsxs("div", { style: { padding: '8px 14px', borderBottom: i < filteredNotes.length - 1 ? '1px dashed #e2e8f0' : 'none' }, children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', marginBottom: 4 }, children: [_jsxs("span", { style: { fontSize: 12, fontWeight: 600 }, children: [n.date, " \u00B7 ", _jsx("span", { style: { color: '#2563eb', fontWeight: 500 }, children: n.type })] }), _jsx("span", { style: { fontSize: 11, color: '#71717a' }, children: n.by })] }), _jsx("div", { style: { fontSize: 11, color: '#3f3f46', lineHeight: 1.65 }, children: n.note })] }, i))) })), filteredIO.length > 0 && (_jsx(HisBox, { id: "sec-io", source: "\u62A4\u7406", title: selectedDay === 'all' ? '近期出入量' : `D${selectedDay} 出入量`, children: _jsxs("table", { className: "his-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { style: { width: 90 }, children: "\u65E5\u671F" }), _jsx("th", { children: "\u5165\u91CF" }), _jsx("th", { children: "\u51FA\u91CF" }), _jsx("th", { children: "\u5C3F\u91CF" }), _jsx("th", { children: "\u5E73\u8861" })] }) }), _jsx("tbody", { children: filteredIO.map((io, i) => {
                                const bal = io.intake - io.output;
                                return (_jsxs("tr", { children: [_jsx("td", { className: "mono", children: io.date }), _jsxs("td", { className: "mono", children: [io.intake, " mL"] }), _jsxs("td", { className: "mono", children: [io.output, " mL"] }), _jsxs("td", { className: "mono", children: [io.urine ?? '—', " mL"] }), _jsxs("td", { className: `mono ${bal > 0 ? 'warn' : bal < -500 ? 'danger' : ''}`, children: [bal > 0 ? '+' : '', bal, " mL"] })] }, i));
                            }) })] }) }))] }));
}
/* ─── 右侧栏：智能体 + 档案摘要 ─── */
function SidePanel({ patient, recommendedAgents, onStartBatch }) {
    const [agentSearch, setAgentSearch] = useState('');
    const [selectedAgents, setSelectedAgents] = useState([]);
    const [allAgentsOpen, setAllAgentsOpen] = useState(false);
    const filteredAgents = agentSearch
        ? recommendedAgents.filter((a) => a.name.includes(agentSearch) || a.code.includes(agentSearch))
        : recommendedAgents;
    const toggleAgent = (id) => setSelectedAgents((s) => s.includes(id) ? s.filter((x) => x !== id) : [...s, id]);
    const allSelected = filteredAgents.length > 0 && filteredAgents.every((a) => selectedAgents.includes(a.id));
    const toggleAll = () => setSelectedAgents(allSelected ? [] : filteredAgents.map((a) => a.id));
    const runBatch = () => {
        onStartBatch(selectedAgents);
        setSelectedAgents([]); // 清空选中
    };
    const runOne = (id) => {
        onStartBatch([id]);
    };
    const abnormalLabs = (patient.labResults ?? [])
        .flatMap((p) => p.items.filter((it) => it.flag && it.flag !== 'normal'))
        .slice(0, 4);
    return (_jsxs("div", { style: {
            width: 320, flexShrink: 0, display: 'flex', flexDirection: 'column',
            borderLeft: '1px solid rgba(15,23,42,0.04)',
            background: '#ffffff',
            overflowY: 'auto',
        }, children: [_jsxs("div", { style: { padding: '12px 14px 8px', flexShrink: 0 }, children: [_jsxs("div", { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }, children: [_jsxs("div", { style: { fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', display: 'inline-flex', alignItems: 'center', gap: 4 }, children: [_jsx(ThunderboltFilled, { style: { color: '#2563eb' } }), "\u53EF\u6267\u884C\u667A\u80FD\u4F53"] }), _jsxs(Button, { size: "small", type: "link", onClick: () => setAllAgentsOpen(true), style: { padding: 0, fontSize: 11 }, children: ["\u5168\u90E8 ", _jsx(RightOutlined, { style: { fontSize: 9 } })] })] }), _jsx(Input, { size: "small", placeholder: "\u641C\u7D22\u667A\u80FD\u4F53", value: agentSearch, onChange: (e) => setAgentSearch(e.target.value), style: { marginBottom: 6 }, allowClear: true }), _jsxs("div", { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '2px 4px 6px', fontSize: 11 }, children: [_jsx(Checkbox, { checked: allSelected, indeterminate: selectedAgents.length > 0 && !allSelected, onChange: toggleAll, children: _jsx("span", { style: { color: '#71717a' }, children: "\u5168\u9009" }) }), _jsxs("span", { style: { color: selectedAgents.length > 0 ? '#2563eb' : '#a1a1aa', fontFamily: "'JetBrains Mono'" }, children: ["\u5DF2\u9009 ", selectedAgents.length, " / ", filteredAgents.length] })] }), filteredAgents.map((a) => {
                        const checked = selectedAgents.includes(a.id);
                        return (_jsxs("div", { style: {
                                padding: '8px 10px', marginBottom: 6,
                                background: checked ? '#eff6ff' : '#fafaf9', borderRadius: 6,
                                border: checked ? '1px solid #2563eb' : '1px solid transparent',
                                display: 'flex', alignItems: 'center', gap: 8,
                                transition: 'all 100ms',
                            }, children: [_jsx(Checkbox, { checked: checked, onChange: () => toggleAgent(a.id) }), _jsxs("div", { style: { flex: 1, minWidth: 0, cursor: 'pointer' }, onClick: () => toggleAgent(a.id), children: [_jsxs("div", { style: { fontSize: 12, fontWeight: 500, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 6 }, children: [a.name, a.priority === 'P0' && _jsx("span", { style: { fontSize: 9, padding: '0 4px', background: '#fef2f2', color: '#dc2626', borderRadius: 2, fontWeight: 600 }, children: "P0" })] }), _jsx("div", { style: { fontSize: 10, color: '#71717a', marginTop: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, children: a.category })] }), _jsx(Tooltip, { title: "\u7ACB\u5373\u8FD0\u884C\u5355\u4E2A", children: _jsx(Button, { size: "small", type: "text", icon: _jsx(PlayCircleOutlined, {}), onClick: (e) => { e.stopPropagation(); runOne(a.id); } }) })] }, a.id));
                    })] }), selectedAgents.length > 0 && (_jsxs("div", { style: {
                    position: 'sticky', bottom: 0, marginTop: 'auto',
                    padding: '10px 14px',
                    background: '#ffffff',
                    borderTop: '1px solid rgba(15,23,42,0.08)',
                    boxShadow: '0 -4px 12px -8px rgba(15, 23, 42, 0.10)',
                }, children: [_jsxs(Button, { type: "primary", icon: _jsx(PlayCircleOutlined, {}), block: true, onClick: runBatch, children: ["\u5BF9\u8BE5\u60A3\u8005\u8FD0\u884C ", selectedAgents.length, " \u4E2A\u667A\u80FD\u4F53"] }), _jsx("div", { style: { fontSize: 10, color: '#71717a', textAlign: 'center', marginTop: 4 }, children: "\u5C06\u8FDB\u5165\u6267\u884C\u5411\u5BFC\u786E\u8BA4\u53C2\u6570" })] })), _jsxs("div", { style: { padding: '8px 14px 14px', borderTop: '1px solid rgba(15,23,42,0.04)' }, children: [_jsx("div", { style: { fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 8 }, children: "\u6863\u6848\u6458\u8981" }), _jsx(SummaryRow, { label: "\u4E3B\u8981\u8BCA\u65AD", value: patient.primaryDiagnosis, danger: true }), _jsx(SummaryRow, { label: "\u8FC7\u654F", value: (patient.allergies ?? patient.allergyDetails?.map((a) => a.substance) ?? []).join('、') || '无', danger: (patient.allergies?.length ?? 0) > 0 }), _jsx(SummaryRow, { label: "\u65E2\u5F80", value: (patient.pastHistory ?? patient.pastConditions ?? []).slice(0, 2).join('；') || '—' }), _jsx(SummaryRow, { label: "\u5728\u7528\u533B\u5631", value: `${(patient.medications ?? []).filter((m) => !m.stoppedAt).length} 种` }), _jsx(SummaryRow, { label: "\u5F02\u5E38\u5316\u9A8C", value: `${abnormalLabs.length} 项`, warn: abnormalLabs.length > 0 }), abnormalLabs.length > 0 && (_jsx("div", { style: { fontSize: 10, color: '#71717a', paddingLeft: 70, marginTop: -2 }, children: abnormalLabs.slice(0, 3).map((it) => (_jsxs("span", { style: { marginRight: 8, fontFamily: "'JetBrains Mono'" }, children: [it.shortName ?? it.name, ' ', _jsxs("strong", { style: { color: it.flag === 'critical' ? '#dc2626' : '#d97706' }, children: [it.value, it.flag === 'high' ? '↑' : '↓'] })] }, it.name))) }))] }), _jsx(Drawer, { open: allAgentsOpen, onClose: () => setAllAgentsOpen(false), width: 520, title: _jsxs(Space, { children: [_jsx(ThunderboltFilled, { style: { color: '#2563eb' } }), _jsx("span", { children: "\u5168\u90E8\u667A\u80FD\u4F53" }), _jsxs("span", { style: { fontSize: 11, color: '#71717a', fontWeight: 400 }, children: ["\u5171 ", agents.length, " \u4E2A"] })] }), children: _jsx(AllAgentsDrawer, { patientId: patient.id, onClose: () => setAllAgentsOpen(false), onStartBatch: onStartBatch }) })] }));
}
/* 全部智能体抽屉内容 —— 含分类筛选 + 搜索 + 多选 + 批量运行 */
function AllAgentsDrawer({ patientId, onClose, onStartBatch }) {
    const [search, setSearch] = useState('');
    const [stage, setStage] = useState('all');
    const [selected, setSelected] = useState([]);
    const filtered = agents.filter((a) => {
        if (a.status === 'archived' || a.status === 'draft')
            return false;
        if (stage !== 'all' && !a.stages.includes(stage))
            return false;
        if (search) {
            const s = search.toLowerCase();
            if (!a.name.includes(search) && !a.code.toLowerCase().includes(s) && !a.category.includes(search))
                return false;
        }
        return true;
    });
    // 按分类分组
    const groups = filtered.reduce((acc, a) => {
        (acc[a.category] = acc[a.category] || []).push(a);
        return acc;
    }, {});
    const toggle = (id) => setSelected((s) => s.includes(id) ? s.filter((x) => x !== id) : [...s, id]);
    const run = () => {
        onStartBatch(selected);
        setSelected([]);
        onClose();
    };
    void patientId;
    return (_jsxs("div", { style: { display: 'flex', flexDirection: 'column', height: '100%' }, children: [_jsxs("div", { style: { display: 'flex', gap: 8, marginBottom: 12 }, children: [_jsx(Input, { placeholder: "\u641C\u7D22\u540D\u79F0 / \u7F16\u7801 / \u7C7B\u522B", value: search, onChange: (e) => setSearch(e.target.value), allowClear: true, prefix: _jsx("span", { style: { color: '#a1a1aa', fontSize: 12 }, children: "\u2315" }) }), _jsx(Segmented, { value: stage, onChange: (v) => setStage(v), options: [
                            { label: '全部', value: 'all' },
                            { label: '入院', value: 'admission' },
                            { label: '院中', value: 'inpatient' },
                            { label: '出院', value: 'discharge' },
                            { label: '院外', value: 'post_discharge' },
                        ] })] }), _jsxs("div", { style: { flex: 1, overflowY: 'auto' }, children: [Object.entries(groups).map(([cat, items]) => (_jsxs("div", { style: { marginBottom: 12 }, children: [_jsxs("div", { style: {
                                    fontSize: 11, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase',
                                    color: '#71717a', padding: '6px 0', position: 'sticky', top: 0, background: '#ffffff', zIndex: 1,
                                }, children: [cat, " ", _jsx("span", { style: { fontFamily: "'JetBrains Mono'", color: '#a1a1aa', marginLeft: 4 }, children: items.length })] }), items.map((a) => {
                                const checked = selected.includes(a.id);
                                return (_jsxs("div", { style: {
                                        padding: '8px 10px', marginBottom: 4,
                                        background: checked ? '#eff6ff' : '#fafaf9', borderRadius: 6,
                                        border: checked ? '1px solid #2563eb' : '1px solid transparent',
                                        display: 'flex', alignItems: 'center', gap: 8,
                                        transition: 'all 100ms',
                                    }, children: [_jsx(Checkbox, { checked: checked, onChange: () => toggle(a.id) }), _jsxs("div", { style: { flex: 1, minWidth: 0, cursor: 'pointer' }, onClick: () => toggle(a.id), children: [_jsxs("div", { style: { fontSize: 12, fontWeight: 500, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 6 }, children: [a.name, a.priority === 'P0' && _jsx("span", { style: { fontSize: 9, padding: '0 4px', background: '#fef2f2', color: '#dc2626', borderRadius: 2, fontWeight: 600 }, children: "P0" }), _jsxs("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa' }, children: ["v", a.currentVersion] })] }), _jsx("div", { style: { fontSize: 10, color: '#71717a', marginTop: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, children: a.description })] }), _jsx(Tooltip, { title: "\u7ACB\u5373\u8FD0\u884C", children: _jsx(Button, { size: "small", type: "text", icon: _jsx(PlayCircleOutlined, {}), onClick: (e) => { e.stopPropagation(); onStartBatch([a.id]); onClose(); } }) })] }, a.id));
                            })] }, cat))), filtered.length === 0 && (_jsx("div", { style: { textAlign: 'center', color: '#a1a1aa', padding: 40, fontSize: 13 }, children: "\u6CA1\u6709\u5339\u914D\u7684\u667A\u80FD\u4F53" }))] }), selected.length > 0 && (_jsx("div", { style: {
                    padding: 12, marginTop: 8,
                    borderTop: '1px solid rgba(15,23,42,0.06)',
                }, children: _jsxs(Button, { type: "primary", block: true, icon: _jsx(PlayCircleOutlined, {}), onClick: run, children: ["\u5BF9\u8BE5\u60A3\u8005\u8FD0\u884C ", selected.length, " \u4E2A\u667A\u80FD\u4F53"] }) }))] }));
}
/* 运行中流式输出（终端风）*/
function RunningStream({ run }) {
    return (_jsxs("div", { style: {
            height: '100%', padding: 20,
            background: '#e5e7eb',
            display: 'flex', flexDirection: 'column',
        }, children: [_jsx(Progress, { percent: run.progress, status: "active", size: "small", style: { marginBottom: 12 } }), _jsxs("div", { style: {
                    flex: 1, overflowY: 'auto',
                    padding: 16, background: '#0f172a', borderRadius: 8,
                    fontFamily: "'JetBrains Mono', monospace", fontSize: 12,
                    color: '#e2e8f0', lineHeight: 1.7, whiteSpace: 'pre-wrap',
                }, children: [run.output || '> 初始化中…', _jsx("span", { style: {
                            display: 'inline-block', width: 8, height: 14,
                            background: '#2563eb', marginLeft: 2, verticalAlign: 'middle',
                            animation: 'blink 1s step-end infinite',
                        } })] })] }));
}
/* Word 公文风格的报告预览 + 下载 */
function WordReportPreview({ run, patient }) {
    const dateStr = new Date(run.startedAt).toISOString().slice(0, 10);
    const dateCN = new Date(run.startedAt).toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' });
    const filename = `${run.title ?? run.agentName}_${dateStr.replace(/-/g, '')}.doc`;
    const reportNo = `RPT-${Math.abs(run.id)}`;
    // 报告内容结构化（用于 Word 公文 + 屏幕预览共用）
    const sections = parseReportSections(run.fullOutput);
    const handleDownload = () => {
        const html = buildWordHtml({
            title: run.title ?? run.agentName,
            reportNo, dateCN,
            patient, agentName: run.agentName, agentCategory: run.agentCategory,
            sections,
            hospitalName: currentHospital.name,
        });
        const blob = new Blob(['﻿' + html], { type: 'application/msword;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
    };
    return (_jsxs("div", { style: { height: '100%', display: 'flex', flexDirection: 'column' }, children: [_jsxs("div", { style: {
                    flexShrink: 0, padding: '10px 16px',
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    background: '#f4f4f5', borderBottom: '1px solid #d4d4d8',
                }, children: [_jsxs("span", { style: { fontSize: 12, color: '#52525b' }, children: [_jsx(FileTextOutlined, { style: { marginRight: 6 } }), _jsx("strong", { style: { color: '#0f172a' }, children: filename }), _jsxs("span", { style: { marginLeft: 8, color: '#a1a1aa' }, children: ["\u00B7 ", Math.max(8, Math.round(run.fullOutput.length / 80)), " KB"] })] }), _jsx(Space, { size: 6, children: _jsx(Button, { size: "small", icon: _jsx(DownloadOutlined, {}), onClick: handleDownload, children: "\u4E0B\u8F7D .doc" }) })] }), _jsxs("div", { style: { flex: 1, overflowY: 'auto', padding: 24, background: '#e5e7eb' }, children: [_jsx(PaperPage, { pageNo: 1, hospitalName: currentHospital.name, reportNo: reportNo, children: _jsxs("div", { style: {
                                display: 'flex', flexDirection: 'column',
                                height: '100%', justifyContent: 'space-between',
                            }, children: [_jsxs("div", { children: [_jsx("h1", { style: {
                                                margin: '120px 0 0',
                                                fontFamily: '"SimHei", "黑体", sans-serif',
                                                fontSize: '28pt', fontWeight: 700,
                                                textAlign: 'center', letterSpacing: '8px',
                                                lineHeight: 1.5,
                                            }, children: run.title ?? '药学评估报告' }), _jsxs("div", { style: {
                                                textAlign: 'center', fontSize: '13pt',
                                                marginTop: 16, color: '#000000',
                                            }, children: ["\uFF08", run.agentCategory, "\u00B7", run.agentName, "\uFF09"] }), _jsx("table", { style: {
                                                width: '70%', margin: '80px auto 0',
                                                borderCollapse: 'collapse',
                                                fontSize: '12pt',
                                            }, children: _jsxs("tbody", { children: [_jsxs("tr", { children: [_jsx("td", { style: tdLabel, children: "\u60A3\u8005\u59D3\u540D" }), _jsx("td", { style: tdVal, children: patient.name }), _jsx("td", { style: tdLabel, children: "\u6027\u522B / \u5E74\u9F84" }), _jsxs("td", { style: tdVal, children: [patient.gender === 'male' ? '男' : '女', " / ", patient.age, " \u5C81"] })] }), _jsxs("tr", { children: [_jsx("td", { style: tdLabel, children: "\u4F4F\u9662\u53F7" }), _jsx("td", { style: tdVal, children: patient.mrn }), _jsx("td", { style: tdLabel, children: "\u5E8A\u4F4D" }), _jsx("td", { style: tdVal, children: patient.bedNo })] }), _jsxs("tr", { children: [_jsx("td", { style: tdLabel, children: "\u79D1\u5BA4" }), _jsx("td", { style: tdVal, children: patient.deptName }), _jsx("td", { style: tdLabel, children: "\u4E3B\u6CBB\u533B\u5E08" }), _jsx("td", { style: tdVal, children: patient.attendingPhysician ?? '—' })] }), _jsxs("tr", { children: [_jsx("td", { style: tdLabel, children: "\u4E3B\u8981\u8BCA\u65AD" }), _jsx("td", { style: tdVal, colSpan: 3, children: patient.primaryDiagnosis })] })] }) })] }), _jsxs("div", { style: { textAlign: 'center', fontSize: '12pt' }, children: [_jsx("div", { style: { marginBottom: 6 }, children: currentHospital.name }), _jsx("div", { children: dateCN })] })] }) }), _jsxs(PaperPage, { pageNo: 2, hospitalName: currentHospital.name, reportNo: reportNo, children: [_jsx("h2", { style: {
                                    margin: '0 0 32px',
                                    fontFamily: '"SimHei", "黑体", sans-serif',
                                    fontSize: '20pt', fontWeight: 700,
                                    textAlign: 'center', letterSpacing: '12px',
                                }, children: "\u76EE\u3000\u3000\u5F55" }), sections.map((s, i) => (_jsxs("div", { style: {
                                    display: 'flex', alignItems: 'baseline',
                                    padding: '6px 0', fontSize: '13pt',
                                }, children: [_jsxs("span", { children: [cnNum(i + 1), "\u3001", s.title] }), _jsx("span", { style: {
                                            flex: 1, margin: '0 6px',
                                            borderBottom: '1px dotted #000000',
                                            transform: 'translateY(-3px)',
                                        } }), _jsx("span", { style: { fontFamily: "'JetBrains Mono'" }, children: i + 3 })] }, i)))] }), _jsxs(PaperPage, { pageNo: 3, hospitalName: currentHospital.name, reportNo: reportNo, children: [sections.map((s, i) => (_jsxs("div", { style: { marginBottom: 20 }, children: [_jsxs("h2", { style: {
                                            margin: '0 0 10px',
                                            fontFamily: '"SimHei", "黑体", sans-serif',
                                            fontSize: '14pt', fontWeight: 700,
                                            color: '#000000',
                                        }, children: [cnNum(i + 1), "\u3001", s.title] }), s.paragraphs.map((p, j) => (p.type === 'list' ? (_jsx("ol", { style: { margin: '6px 0', paddingLeft: '2em' }, children: p.items.map((item, k) => (_jsx("li", { style: { marginBottom: 4 }, children: item }, k))) }, j)) : p.type === 'sub' ? (_jsxs("div", { style: { margin: '8px 0' }, children: [_jsxs("h3", { style: { margin: '0 0 4px', fontSize: '12pt', fontWeight: 700 }, children: ["\uFF08", cnNum(j + 1), "\uFF09", p.title] }), p.body && _jsx("p", { style: pStyle, children: p.body })] }, j)) : (_jsx("p", { style: pStyle, children: p.text }, j))))] }, i))), _jsxs("div", { style: { marginTop: 60, textAlign: 'right', fontSize: '12pt' }, children: [_jsx("div", { children: currentHospital.name }), _jsx("div", { style: { marginTop: 6 }, children: dateCN })] })] })] })] }));
}
/* 模拟一页 A4 纸的容器 */
function PaperPage({ pageNo, hospitalName, reportNo, children }) {
    return (_jsxs("div", { style: {
            width: '100%', maxWidth: 720, margin: '0 auto 24px',
            background: '#ffffff',
            boxShadow: '0 2px 12px rgba(15, 23, 42, 0.12)',
            padding: '56px 64px',
            minHeight: 920, // 接近 A4 比例
            fontFamily: '"SimSun", "宋体", "Songti SC", "STSong", serif',
            color: '#000000',
            fontSize: '12pt',
            lineHeight: 1.75,
            position: 'relative',
            display: 'flex', flexDirection: 'column',
        }, children: [_jsxs("div", { style: {
                    paddingBottom: 6, marginBottom: 24,
                    borderBottom: '1px solid #000000',
                    display: 'flex', justifyContent: 'space-between',
                    fontSize: '9pt',
                }, children: [_jsx("span", { children: hospitalName }), _jsxs("span", { children: ["\u62A5\u544A\u7F16\u53F7\u3000", reportNo] })] }), _jsx("div", { style: { flex: 1 }, children: children }), _jsxs("div", { style: {
                    marginTop: 28, paddingTop: 6,
                    borderTop: '1px solid #000000',
                    display: 'flex', justifyContent: 'space-between',
                    fontSize: '9pt',
                }, children: [_jsx("span", { children: "\u672C\u62A5\u544A\u7531 AI \u81EA\u52A8\u751F\u6210\uFF0C\u4EC5\u4F9B\u836F\u5E08\u5BA1\u6838\u53C2\u8003" }), _jsxs("span", { children: ["\u2014 ", pageNo, " \u2014"] })] })] }));
}
const pStyle = {
    margin: '6px 0',
    textIndent: '2em',
    textAlign: 'justify',
};
const tdLabel = {
    border: '1px solid #000000',
    padding: '6px 10px',
    background: '#f4f4f5',
    width: '18%',
    fontWeight: 700,
};
const tdVal = {
    border: '1px solid #000000',
    padding: '6px 10px',
};
function cnNum(n) {
    return ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'][n - 1] ?? String(n);
}
function dayChip(active) {
    return {
        padding: '4px 10px',
        border: 'none', cursor: 'pointer',
        borderRadius: 6,
        background: active ? '#2563eb' : '#ffffff',
        color: active ? '#ffffff' : '#3f3f46',
        boxShadow: active ? 'none' : '0 0 0 1px rgba(15,23,42,0.06)',
        fontSize: 12,
        flexShrink: 0,
        transition: 'all 120ms',
        whiteSpace: 'nowrap',
    };
}
/* 把 fullOutput 文本解析成章节结构 */
function parseReportSections(text) {
    const lines = text.split('\n').map((l) => l.trim());
    const sections = [];
    let cur = null;
    for (const line of lines) {
        if (!line)
            continue;
        if (line.startsWith('【') && line.endsWith('】')) {
            cur = { title: line.replace(/^【|】$/g, ''), paragraphs: [] };
            sections.push(cur);
            continue;
        }
        if (!cur) {
            cur = { title: '执行摘要', paragraphs: [] };
            sections.push(cur);
        }
        // 编号项 1. 2. 3. 或 ① ② ③
        if (/^[①②③④⑤⑥⑦⑧⑨⑩]/.test(line) || /^\d+[.\s)、]/.test(line)) {
            const last = cur.paragraphs[cur.paragraphs.length - 1];
            const item = line.replace(/^[①②③④⑤⑥⑦⑧⑨⑩]\s*/, '').replace(/^\d+[.\s)、]+\s*/, '');
            if (last && last.type === 'list')
                last.items.push(item);
            else
                cur.paragraphs.push({ type: 'list', items: [item] });
        }
        else if (line.startsWith('>')) {
            cur.paragraphs.push({ type: 'text', text: line.slice(1).trim() });
        }
        else {
            cur.paragraphs.push({ type: 'text', text: line });
        }
    }
    return sections;
}
/* 生成 Word 兼容的 HTML 字符串（标题页、目录页、正文页分页）*/
function buildWordHtml({ title, reportNo, dateCN, patient, agentName, agentCategory, sections, hospitalName }) {
    const tocItems = sections.map((s, i) => `
    <p class="MsoToc1 toc-item">
      <span>${cnNum(i + 1)}、${escapeHtml(s.title)}</span>
      <span class="toc-leader"></span>
      <span>${i + 3}</span>
    </p>`).join('');
    const body = sections.map((s, i) => {
        const ps = s.paragraphs.map((p) => {
            if (p.type === 'list') {
                return '<ol>' + p.items.map((it) => `<li>${escapeHtml(it)}</li>`).join('') + '</ol>';
            }
            if (p.type === 'sub') {
                return `<h3>（${cnNum(1)}）${escapeHtml(p.title)}</h3>` + (p.body ? `<p>${escapeHtml(p.body)}</p>` : '');
            }
            return `<p>${escapeHtml(p.text)}</p>`;
        }).join('');
        return `<h2 class="MsoHeading1">${cnNum(i + 1)}、${escapeHtml(s.title)}</h2>${ps}`;
    }).join('');
    // Word 强制分页：page-break-before / mso-special-character
    const pageBreak = `<br clear=all style='mso-special-character:line-break;page-break-before:always' />`;
    return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="UTF-8">
<title>${escapeHtml(title)}</title>
<style>
  @page { size: A4; margin: 2.54cm 2cm; }
  body { font-family: "SimSun", "宋体", serif; font-size: 12pt; line-height: 1.75; color: #000; }
  h1 { font-family: "SimHei", "黑体", sans-serif; font-size: 28pt; font-weight: bold; text-align: center; letter-spacing: 8pt; margin: 0 0 16pt; }
  h2.MsoHeading1 { font-family: "SimHei", "黑体", sans-serif; font-size: 14pt; font-weight: bold; margin: 18pt 0 10pt; mso-outline-level: 1; }
  h3 { font-family: "SimSun", "宋体", serif; font-size: 12pt; font-weight: bold; margin: 10pt 0 4pt; mso-outline-level: 2; }
  p  { margin: 6pt 0; text-indent: 2em; text-align: justify; }
  ol { margin: 6pt 0 6pt 2em; }
  li { margin-bottom: 4pt; }
  table { width: 70%; border-collapse: collapse; margin: 80pt auto 0; }
  td { border: 1px solid #000; padding: 6pt 10pt; font-size: 12pt; }
  .tdLabel { background: #f4f4f5; width: 22%; font-weight: bold; }
  .subtitle { text-align: center; font-size: 13pt; margin: 0 0 18pt; }
  .toc-title { font-family: "SimHei", sans-serif; font-size: 20pt; font-weight: bold; text-align: center; letter-spacing: 12pt; margin: 0 0 32pt; }
  .toc-item { display: flex; text-indent: 0; margin: 6pt 0; font-size: 13pt; }
  .toc-leader { flex: 1; border-bottom: 1px dotted #000; margin: 0 6pt; transform: translateY(-3pt); }
  .sign { margin-top: 30pt; text-align: right; }
  .cover-title { margin-top: 120pt; }
  .cover-sign  { margin-top: 200pt; text-align: center; font-size: 12pt; }
</style>
<!--[if gte mso 9]><xml>
<w:WordDocument>
  <w:View>Print</w:View>
  <w:Zoom>100</w:Zoom>
  <w:DoNotOptimizeForBrowser/>
</w:WordDocument>
</xml><![endif]-->
</head>
<body>

<!-- ============ 第 1 页：封面 ============ -->
<h1 class="cover-title">${escapeHtml(title)}</h1>
<p class="subtitle">（${escapeHtml(agentCategory)} · ${escapeHtml(agentName)}）</p>
<table>
  <tr>
    <td class="tdLabel">患者姓名</td><td>${escapeHtml(patient.name)}</td>
    <td class="tdLabel">性别 / 年龄</td><td>${patient.gender === 'male' ? '男' : '女'} / ${patient.age} 岁</td>
  </tr>
  <tr>
    <td class="tdLabel">住院号</td><td>${escapeHtml(patient.mrn)}</td>
    <td class="tdLabel">床位</td><td>${escapeHtml(patient.bedNo)}</td>
  </tr>
  <tr>
    <td class="tdLabel">科室</td><td>${escapeHtml(patient.deptName)}</td>
    <td class="tdLabel">主治医师</td><td>${escapeHtml(patient.attendingPhysician ?? '—')}</td>
  </tr>
  <tr>
    <td class="tdLabel">主要诊断</td><td colspan="3">${escapeHtml(patient.primaryDiagnosis)}</td>
  </tr>
</table>
<p class="cover-sign">${escapeHtml(hospitalName)}</p>
<p class="cover-sign" style="margin-top:6pt;">${escapeHtml(dateCN)}</p>

${pageBreak}

<!-- ============ 第 2 页：目录（Word TOC 字段）============ -->
<p class="toc-title">目　　录</p>
<!--[if supportFields]><span style='mso-element:field-begin'></span><span> TOC \\o "1-3" \\h \\z \\u </span><span style='mso-element:field-separator'></span><![endif]-->
${tocItems}
<!--[if supportFields]><span style='mso-element:field-end'></span><![endif]-->

${pageBreak}

<!-- ============ 第 3 页起：正文 ============ -->
${body}

<p class="sign">${escapeHtml(hospitalName)}</p>
<p class="sign">${escapeHtml(dateCN)}</p>

</body>
</html>`;
}
function escapeHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function SummaryRow({ label, value, danger, warn }) {
    const color = danger ? '#dc2626' : warn ? '#d97706' : '#0f172a';
    return (_jsxs("div", { style: { display: 'flex', alignItems: 'flex-start', fontSize: 12, padding: '4px 0', lineHeight: 1.55 }, children: [_jsx("span", { style: { width: 70, flexShrink: 0, color: '#71717a', fontSize: 11 }, children: label }), _jsx("span", { style: { flex: 1, minWidth: 0, color, fontWeight: danger || warn ? 500 : 400 }, children: value })] }));
}

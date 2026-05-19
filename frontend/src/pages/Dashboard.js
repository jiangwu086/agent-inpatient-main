import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
// 工作台 v6 · 三栏 Inbox · 可拖动 · 右栏完整报告
import { Button, Select, Input, Tooltip } from 'antd';
import { useNavigate } from 'react-router-dom';
import { useState, useMemo, useRef, useEffect } from 'react';
import { DirectorDashboard } from './DirectorDashboard';
import { ArrowRightOutlined, CheckCircleFilled, FileTextOutlined, MonitorOutlined, ApartmentOutlined, MedicineBoxOutlined, ReadOutlined, ThunderboltFilled, ClockCircleOutlined, WarningFilled, CheckOutlined, RollbackOutlined, StopOutlined, SearchOutlined, } from '@ant-design/icons';
import { todoTasks } from '@/mock';
import { detailedPatient } from '@/mock/patient-detail';
import { RiskBadge } from '@/components/ui';
import { useCurrentRole } from '@/stores/role';
import { useUiStore } from '@/stores/ui';
const typeConf = {
    prescription_review: { label: '审方', color: '#2563eb' },
    monitoring: { label: '监护', color: '#2563eb' },
    consultation: { label: '会诊', color: '#7c3aed' },
    mdt: { label: 'MDT', color: '#7c3aed' },
    reconciliation: { label: '用药重整', color: '#0369a1' },
    individualized: { label: '方案优化', color: '#0369a1' },
    adr_followup: { label: 'ADR', color: '#dc2626' },
    critical_value: { label: '危急值', color: '#dc2626' },
    discharge_education: { label: '出院教育', color: '#d97706' },
    chronic_followup: { label: '慢病随访', color: '#16a34a' },
    outpatient_consult: { label: '门诊咨询', color: '#16a34a' },
    pharmacy_clinic: { label: '药学门诊', color: '#16a34a' },
    report_review: { label: '审报告', color: '#0369a1' },
};
// 匹配模式（药师 ↔ 患者）的视觉编码
const originConf = {
    ward: { kind: '病区', color: '#2563eb', bg: 'rgba(37,99,235,0.10)' },
    dept: { kind: '科室', color: '#2563eb', bg: 'rgba(37,99,235,0.10)' },
    physician: { kind: '医师组', color: '#16a34a', bg: 'rgba(22,163,74,0.10)' },
    cohort: { kind: '群组', color: '#7c3aed', bg: 'rgba(124,58,237,0.10)' },
    drug_specialty: { kind: '药品专管', color: '#d97706', bg: 'rgba(217,119,6,0.10)' },
    dispatch: { kind: '派单', color: '#dc2626', bg: 'rgba(220,38,38,0.10)' },
};
// 当前药师的所有归属（mock，未来从后端读）
const myMemberships = [
    { type: 'ward', label: '分管 RICU', count: 12 },
    { type: 'dept', label: '分管心血管内科', count: 8 },
    { type: 'drug_specialty', label: '抗菌药特殊级专管', count: 24 },
    { type: 'cohort', label: 'eGFR<60 + 抗菌药', count: 8 },
    { type: 'cohort', label: '心衰高危群组', count: 5 },
    { type: 'physician', label: '跟随刘大夫医疗组', count: '—' },
    { type: 'dispatch', label: '临时派单', count: 3 },
];
const buckets = [
    { key: 'all', label: '全部', icon: _jsx(ThunderboltFilled, {}), types: null },
    { key: 'review', label: '审方', icon: _jsx(MedicineBoxOutlined, {}), types: ['prescription_review'] },
    { key: 'monitor', label: '用药监护', icon: _jsx(MonitorOutlined, {}), types: ['monitoring', 'critical_value', 'adr_followup'] },
    { key: 'ward', label: '查房会诊', icon: _jsx(ApartmentOutlined, {}), types: ['consultation', 'mdt'] },
    { key: 'discharge', label: '出院相关', icon: _jsx(FileTextOutlined, {}), types: ['discharge_education', 'reconciliation'] },
    { key: 'report', label: '审报告', icon: _jsx(ReadOutlined, {}), types: ['report_review'] },
];
function slaText(due) {
    if (!due)
        return null;
    const mins = Math.floor((new Date(due).getTime() - Date.now()) / 60000);
    if (mins <= 0)
        return { text: '已超时', tone: 'overdue', mins };
    if (mins < 120)
        return { text: `${Math.floor(mins / 60)}h${mins % 60}m`, tone: 'urgent', mins };
    return { text: `${Math.floor(mins / 60)}h${mins % 60}m`, tone: 'normal', mins };
}
// 拖动条
function Resizer({ onDrag }) {
    const dragging = useRef(false);
    const startX = useRef(0);
    useEffect(() => {
        const onMove = (e) => {
            if (!dragging.current)
                return;
            onDrag(e.clientX - startX.current);
            startX.current = e.clientX;
        };
        const onUp = () => { dragging.current = false; document.body.style.cursor = ''; document.body.style.userSelect = ''; };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
        return () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
    }, [onDrag]);
    return (_jsx("div", { onMouseDown: (e) => {
            dragging.current = true;
            startX.current = e.clientX;
            document.body.style.cursor = 'col-resize';
            document.body.style.userSelect = 'none';
        }, style: {
            width: 4, flexShrink: 0, cursor: 'col-resize',
            background: 'transparent', position: 'relative', zIndex: 10,
        }, className: "col-resizer" }));
}
export default function Dashboard() {
    const navigate = useNavigate();
    const role = useCurrentRole();
    // 角色变化时重置默认 bucket / filter
    const [bucketKey, setBucketKey] = useState(role.defaultBucket);
    const [riskFilter, setRiskFilter] = useState(role.defaultRiskFilter ?? []);
    const [originFilter, setOriginFilter] = useState(null); // 归属来源过滤（单选）
    const [search, setSearch] = useState('');
    const [selectedId, setSelectedId] = useState(todoTasks[0]?.id ?? null);
    const [leftW, setLeftW] = useState(180);
    const [centerW, setCenterW] = useState(280);
    // 右栏 ToC + Header auto-hide
    const bodyScrollRef = useRef(null);
    const [activeSec, setActiveSec] = useState('sec-basic');
    const chromeHidden = useUiStore((s) => s.chromeHidden);
    const setChromeHidden = useUiStore((s) => s.setChromeHidden);
    useEffect(() => {
        setBucketKey(role.defaultBucket);
        setRiskFilter(role.defaultRiskFilter ?? []);
    }, [role.id]);
    // 监听右栏滚动，高亮当前 section
    useEffect(() => {
        const root = bodyScrollRef.current;
        if (!root)
            return;
        const obs = new IntersectionObserver((entries) => {
            const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio);
            if (visible[0]?.target?.id)
                setActiveSec(visible[0].target.id);
        }, { root, rootMargin: '-10% 0px -70% 0px', threshold: [0, 0.25, 0.5, 1] });
        root.querySelectorAll('[id^="sec-"]').forEach((el) => obs.observe(el));
        return () => obs.disconnect();
    }, [selectedId]);
    // 右栏滚动 → 收起 / 展开 顶部 Header
    useEffect(() => {
        const root = bodyScrollRef.current;
        if (!root)
            return;
        const onScroll = () => {
            const top = root.scrollTop;
            const hidden = useUiStore.getState().chromeHidden;
            if (top > 80 && !hidden)
                setChromeHidden(true);
            else if (top < 30 && hidden)
                setChromeHidden(false);
        };
        root.addEventListener('scroll', onScroll, { passive: true });
        return () => {
            root.removeEventListener('scroll', onScroll);
            setChromeHidden(false);
        };
    }, [setChromeHidden]);
    const bucket = buckets.find((b) => b.key === bucketKey) ?? buckets[0];
    const filtered = useMemo(() => {
        return todoTasks
            .filter((t) => bucket.types == null || bucket.types.includes(t.type))
            .filter((t) => riskFilter.length === 0 || (t.riskLevel && riskFilter.includes(t.riskLevel)))
            .filter((t) => {
            if (!originFilter)
                return true;
            return (t.origins ?? []).some((o) => `${o.type}|${o.label}` === originFilter);
        })
            .filter((t) => {
            if (!search)
                return true;
            const s = search.toLowerCase();
            return t.title.toLowerCase().includes(s)
                || (t.patientName ?? '').toLowerCase().includes(s)
                || (t.bedNo ?? '').includes(search);
        })
            .sort((a, b) => {
            const sa = slaText(a.slaDueAt)?.mins ?? Infinity;
            const sb = slaText(b.slaDueAt)?.mins ?? Infinity;
            return sa - sb;
        });
    }, [bucketKey, riskFilter, originFilter, search]);
    // 主任角色走 dashboard 模式（所有 hooks 之后才能 early return）
    if (role.layoutMode === 'dashboard')
        return _jsx(DirectorDashboard, {});
    const selected = todoTasks.find((t) => t.id === selectedId) ?? filtered[0];
    const selectedSla = slaText(selected?.slaDueAt);
    const bucketCount = (b) => b.types == null
        ? todoTasks.filter((t) => t.status !== 'completed').length
        : todoTasks.filter((t) => b.types.includes(t.type) && t.status !== 'completed').length;
    const overdueCount = todoTasks.filter((t) => slaText(t.slaDueAt)?.tone === 'overdue').length;
    const urgentCount = todoTasks.filter((t) => slaText(t.slaDueAt)?.tone === 'urgent').length;
    return (_jsx("div", { style: {
            margin: -24,
            height: chromeHidden ? '100vh' : 'calc(100vh - 52px)',
            transition: 'height 220ms cubic-bezier(0.2, 0.8, 0.2, 1)',
            display: 'flex', flexDirection: 'column',
            background: '#ffffff',
        }, children: _jsxs("div", { style: { flex: 1, display: 'flex', overflow: 'hidden' }, children: [_jsxs("div", { style: {
                        width: leftW, flexShrink: 0,
                        background: '#fafaf9', overflowY: 'auto',
                    }, children: [_jsx("div", { style: { padding: '14px 16px 8px', fontSize: 10, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#a1a1aa' }, children: "\u5F85\u529E" }), buckets.filter((b) => role.visibleBuckets.includes(b.key)).map((b) => {
                            const active = b.key === bucketKey;
                            const count = bucketCount(b);
                            return (_jsxs("button", { onClick: () => setBucketKey(b.key), style: {
                                    width: '100%', padding: '7px 16px',
                                    display: 'flex', alignItems: 'center', gap: 10,
                                    background: active ? '#ffffff' : 'transparent',
                                    border: 'none', borderLeft: active ? '2px solid #2563eb' : '2px solid transparent',
                                    color: active ? '#2563eb' : '#3f3f46', cursor: 'pointer',
                                    fontSize: 13, fontWeight: active ? 600 : 400, textAlign: 'left',
                                    transition: 'all 120ms',
                                }, children: [_jsx("span", { style: { fontSize: 13, color: active ? '#2563eb' : '#71717a' }, children: b.icon }), _jsx("span", { style: { flex: 1 }, children: b.label }), _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: count > 0 ? (active ? '#2563eb' : '#71717a') : '#cbd5e1' }, children: count })] }, b.key));
                        }), _jsx("div", { style: { padding: '14px 16px 6px', marginTop: 8, fontSize: 10, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#a1a1aa' }, children: "\u6211\u7684\u5F52\u5C5E" }), myMemberships.map((m) => {
                            const key = `${m.type}|${m.label}`;
                            const active = originFilter === key;
                            const c = originConf[m.type];
                            return (_jsxs("button", { onClick: () => setOriginFilter(active ? null : key), style: {
                                    width: '100%', padding: '5px 16px',
                                    display: 'flex', alignItems: 'center', gap: 8,
                                    background: active ? c.bg : 'transparent',
                                    border: 'none', borderLeft: active ? `2px solid ${c.color}` : '2px solid transparent',
                                    cursor: 'pointer', textAlign: 'left',
                                    fontSize: 12, color: active ? c.color : '#3f3f46', fontWeight: active ? 600 : 400,
                                    transition: 'all 120ms',
                                }, children: [_jsx("span", { style: { width: 5, height: 5, borderRadius: 3, background: c.color, flexShrink: 0 } }), _jsx("span", { style: { flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, children: m.label }), _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 10, color: active ? c.color : '#a1a1aa' }, children: m.count })] }, key));
                        }), _jsx("div", { style: { padding: '14px 16px 8px', marginTop: 8, fontSize: 10, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#a1a1aa' }, children: "SLA" }), _jsxs("div", { style: { padding: '4px 16px', display: 'flex', justifyContent: 'space-between', fontSize: 13 }, children: [_jsxs("span", { style: { color: '#dc2626' }, children: [_jsx(WarningFilled, { style: { marginRight: 6, fontSize: 11 } }), "\u8D85\u65F6"] }), _jsx("span", { style: { fontFamily: "'JetBrains Mono'", color: overdueCount > 0 ? '#dc2626' : '#cbd5e1', fontWeight: 600 }, children: overdueCount })] }), _jsxs("div", { style: { padding: '4px 16px', display: 'flex', justifyContent: 'space-between', fontSize: 13 }, children: [_jsxs("span", { style: { color: '#d97706' }, children: [_jsx(ClockCircleOutlined, { style: { marginRight: 6, fontSize: 11 } }), "2h \u5185"] }), _jsx("span", { style: { fontFamily: "'JetBrains Mono'", color: urgentCount > 0 ? '#d97706' : '#cbd5e1', fontWeight: 600 }, children: urgentCount })] }), _jsx("div", { style: { padding: '14px 16px 8px', marginTop: 8, fontSize: 10, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#a1a1aa' }, children: "\u5FEB\u6377\u5165\u53E3" }), role.quickAccess.map((q) => (_jsxs("button", { onClick: () => navigate(q.link), style: { width: '100%', padding: '6px 16px', display: 'flex', justifyContent: 'space-between',
                                background: 'transparent', border: 'none', color: '#3f3f46', cursor: 'pointer', fontSize: 13, textAlign: 'left' }, children: [_jsx("span", { children: q.label }), _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#a1a1aa' }, children: q.count })] }, q.label)))] }), _jsx(Resizer, { onDrag: (dx) => setLeftW((w) => Math.max(140, Math.min(360, w + dx))) }), _jsxs("div", { style: { width: centerW, flexShrink: 0, display: 'flex', flexDirection: 'column' }, children: [_jsxs("div", { style: {
                                padding: '12px 14px 8px', flexShrink: 0,
                                display: 'flex', alignItems: 'center', gap: 6,
                            }, children: [_jsxs("div", { style: { flex: 1, minWidth: 0 }, children: [_jsx("div", { style: { fontSize: 14, fontWeight: 600, color: '#09090b' }, children: bucket.label }), _jsxs("div", { style: { fontSize: 11, color: '#71717a' }, children: [filtered.length, " \u6761 \u00B7 \u6309 SLA \u6392\u5E8F"] })] }), _jsx(Select, { mode: "multiple", placeholder: "\u98CE\u9669", allowClear: true, value: riskFilter, onChange: setRiskFilter, size: "small", style: { minWidth: 110 }, maxTagCount: "responsive", options: [
                                        { value: 'high', label: '高危' },
                                        { value: 'medium', label: '中危' },
                                        { value: 'low', label: '关注' },
                                    ] })] }), _jsx("div", { style: { padding: '4px 14px 8px', flexShrink: 0 }, children: _jsx(Input, { size: "small", prefix: _jsx(SearchOutlined, { style: { color: '#a1a1aa', fontSize: 11 } }), placeholder: "\u641C\u7D22\u60A3\u8005 / \u5E8A\u53F7 / \u4EFB\u52A1", value: search, onChange: (e) => setSearch(e.target.value), allowClear: true }) }), _jsxs("div", { style: { flex: 1, overflowY: 'auto' }, children: [filtered.length === 0 && (_jsxs("div", { style: { padding: 60, textAlign: 'center', color: '#a1a1aa' }, children: [_jsx(CheckCircleFilled, { style: { fontSize: 28, color: '#d4d4d8', marginBottom: 10 } }), _jsx("div", { style: { fontSize: 13 }, children: "\u6CA1\u6709\u5339\u914D\u7684\u4EFB\u52A1" })] })), filtered.map((t) => {
                                    const active = t.id === selected?.id;
                                    const tc = typeConf[t.type];
                                    const sla = slaText(t.slaDueAt);
                                    return (_jsxs("div", { onClick: () => setSelectedId(t.id), style: {
                                            margin: '2px 8px',
                                            padding: '10px 12px',
                                            borderRadius: 8,
                                            background: active ? '#eff6ff' : 'transparent',
                                            cursor: 'pointer',
                                            transition: 'background 120ms',
                                        }, onMouseEnter: (e) => { if (!active)
                                            e.currentTarget.style.background = '#fafafa'; }, onMouseLeave: (e) => { if (!active)
                                            e.currentTarget.style.background = 'transparent'; }, children: [_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }, children: [t.riskLevel && _jsx(RiskBadge, { level: t.riskLevel }), _jsx("span", { style: { fontSize: 11, color: tc.color, fontWeight: 600 }, children: tc.label }), sla && (_jsxs("span", { style: {
                                                            marginLeft: 'auto', fontFamily: "'JetBrains Mono'", fontSize: 11, fontWeight: 500,
                                                            color: sla.tone === 'overdue' ? '#dc2626' : sla.tone === 'urgent' ? '#d97706' : '#71717a',
                                                        }, children: [sla.tone === 'overdue' && _jsx(WarningFilled, { style: { marginRight: 3, fontSize: 9 } }), sla.text] }))] }), _jsxs("div", { style: { fontSize: 12, fontWeight: 600, color: '#09090b', marginBottom: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, children: [t.patientName ?? '—', " ", _jsx("span", { style: { fontFamily: "'JetBrains Mono'", color: '#a1a1aa', fontWeight: 400, marginLeft: 4 }, children: t.bedNo })] }), _jsx("div", { style: { fontSize: 11, color: '#3f3f46', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, children: t.title }), (t.origins ?? []).length > 0 && (_jsx("div", { style: { display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }, children: t.origins.map((o, i) => (_jsx(Tooltip, { title: o.detail, children: _jsxs("span", { style: {
                                                            fontSize: 10, padding: '1px 6px', borderRadius: 3,
                                                            background: originConf[o.type]?.bg, color: originConf[o.type]?.color,
                                                            display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 500,
                                                        }, children: [_jsx("span", { style: { width: 4, height: 4, borderRadius: 2, background: originConf[o.type]?.color } }), o.label] }) }, i))) }))] }, t.id));
                                })] })] }), _jsx(Resizer, { onDrag: (dx) => setCenterW((w) => Math.max(240, Math.min(600, w + dx))) }), _jsx("div", { style: { flex: 1, minWidth: 480, display: 'flex', flexDirection: 'column', background: '#f8fafc' }, children: !selected ? (_jsx("div", { style: { padding: 60, textAlign: 'center', color: '#a1a1aa' }, children: "\u9009\u62E9\u4EFB\u52A1\u67E5\u770B\u8BE6\u60C5" })) : (_jsxs(_Fragment, { children: [_jsxs("div", { style: { display: 'none' }, children: [_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 10 }, children: [_jsx("span", { style: { fontSize: 14, fontWeight: 600, color: '#09090b', letterSpacing: '-0.005em' }, children: "\u4F4F\u9662\u533B\u5631\u5BA1\u67E5\u5355" }), _jsxs("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }, children: ["RPT-", selected.id] }), _jsx("span", { style: { fontSize: 10, padding: '2px 7px', background: '#fef2f2', color: '#dc2626', borderRadius: 4, fontWeight: 600, border: '1px solid #fecaca' }, children: "\u9AD8\u98CE\u9669" })] }), _jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 10, fontSize: 11, color: '#71717a' }, children: [_jsx("span", { children: new Date(selected.createdAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) }), _jsx("span", { style: { color: '#d4d4d8' }, children: "\u00B7" }), _jsx("span", { children: "\u533B\u5631\u5BA1\u6838 #5 v4.1" }), selected.link && (_jsx(Tooltip, { title: "\u6253\u5F00\u5B8C\u6574\u5BA1\u65B9\u9875", children: _jsx(Button, { size: "small", type: "text", icon: _jsx(ArrowRightOutlined, {}), onClick: () => navigate(selected.link) }) }))] })] }), _jsxs("div", { style: { flex: 1, position: 'relative', overflow: 'hidden', background: '#f8fafc' }, children: [_jsxs("div", { ref: bodyScrollRef, style: { height: '100%', overflowY: 'auto', padding: '10px 14px', scrollbarGutter: 'stable' }, children: [_jsx(HisBox, { id: "sec-basic", source: "HIS", title: "\u75C5\u6848\u9996\u9875 / \u5165\u9662\u4FE1\u606F", children: _jsx(HisGrid, { items: [
                                                        { k: '姓名', v: `${detailedPatient.name} (${detailedPatient.gender === 'male' ? '男' : '女'})`, bold: true },
                                                        { k: '年龄', v: `${detailedPatient.age} 岁` },
                                                        { k: '病案号', v: detailedPatient.mrn },
                                                        { k: '住院号', v: detailedPatient.hzNo ?? '—' },
                                                        { k: '床位', v: detailedPatient.bedNo },
                                                        { k: '科室', v: detailedPatient.deptName },
                                                        { k: '主治', v: detailedPatient.attendingPhysician ?? '—' },
                                                        { k: '住院医师', v: detailedPatient.resident ?? '—' },
                                                        { k: '入院日期', v: new Date(detailedPatient.admittedAt).toLocaleDateString('zh-CN') + ` · D${detailedPatient.lengthOfStayDays}` },
                                                        { k: '入院途径', v: detailedPatient.admissionRoute ?? '—' },
                                                        { k: '医保', v: detailedPatient.insuranceType ?? '—' },
                                                        { k: '紧急联系', v: detailedPatient.emergencyContact ? `${detailedPatient.emergencyContact.name} (${detailedPatient.emergencyContact.relation}) ${detailedPatient.emergencyContact.phone}` : '—', span: 2 },
                                                    ] }) }), detailedPatient.vitals && (_jsx(HisBox, { id: "sec-vitals", source: ["HIS", "护理"], title: "\u5165\u9662\u4F53\u5F81", children: _jsx(HisGrid, { cols: 3, items: [
                                                        { k: '体温 T', v: `${detailedPatient.vitals.t} °C`, danger: (detailedPatient.vitals.t ?? 0) > 37.3 },
                                                        { k: '脉搏 P', v: `${detailedPatient.vitals.p} bpm` },
                                                        { k: '呼吸 R', v: `${detailedPatient.vitals.r} /min` },
                                                        { k: '血压 BP', v: `${detailedPatient.vitals.bpSys}/${detailedPatient.vitals.bpDia} mmHg`, warn: (detailedPatient.vitals.bpSys ?? 0) > 140 },
                                                        { k: '血氧', v: `${detailedPatient.vitals.spo2}%`, danger: (detailedPatient.vitals.spo2 ?? 100) < 92 },
                                                        { k: 'BMI', v: `${detailedPatient.vitals.bmi} (${detailedPatient.vitals.heightCm}cm/${detailedPatient.vitals.weightKg}kg)` },
                                                    ] }) })), _jsx(HisBox, { id: "sec-history", source: "EMR", title: "\u75C5\u53F2", children: _jsxs("div", { style: { padding: '6px 14px 10px', fontSize: 12, lineHeight: 1.75 }, children: [_jsx(BlockLine, { k: "\u4E3B\u8BC9", v: detailedPatient.chiefComplaint }), _jsx(BlockLine, { k: "\u73B0\u75C5\u53F2", v: detailedPatient.presentIllness }), _jsx(BlockLine, { k: "\u65E2\u5F80\u53F2", v: (detailedPatient.pastHistory ?? []).join('；') }), _jsx(BlockLine, { k: "\u624B\u672F\u5916\u4F24", v: (detailedPatient.surgicalHistory ?? []).join('；') }), _jsx(BlockLine, { k: "\u8F93\u8840\u53F2", v: detailedPatient.bloodTransfusion }), _jsx(BlockLine, { k: "\u5BB6\u65CF\u53F2", v: detailedPatient.familyHistory }), _jsx(BlockLine, { k: "\u4E2A\u4EBA\u53F2", v: `${detailedPatient.socialHistory?.smoking ?? ''}；${detailedPatient.socialHistory?.drinking ?? ''}；${detailedPatient.socialHistory?.occupation ?? ''}` }), _jsx(BlockLine, { k: "\u5A5A\u80B2\u53F2", v: detailedPatient.marriageHistory })] }) }), _jsx(HisBox, { id: "sec-allergy", source: ["EMR", "HIS"], title: "\u8FC7\u654F\u53F2", danger: true, children: _jsx("div", { style: { padding: '6px 14px 10px' }, children: (detailedPatient.allergyDetails ?? []).map((a, i) => (_jsxs("div", { style: { fontSize: 12, color: '#dc2626', marginBottom: 4 }, children: [_jsx("strong", { children: a.substance }), _jsxs("span", { style: { color: '#71717a', marginLeft: 8 }, children: ["\u53CD\u5E94 ", a.reaction ?? '—', " \u00B7 \u4E25\u91CD\u5EA6 ", a.severity === 'severe' ? '重' : a.severity === 'moderate' ? '中' : '轻'] })] }, i))) }) }), _jsx(HisBox, { id: "sec-diagnosis", source: "HIS", title: "\u5F53\u524D\u8BCA\u65AD", children: _jsxs("table", { className: "his-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { style: { width: 40 }, children: "#" }), _jsx("th", { style: { width: 100 }, children: "ICD-10" }), _jsx("th", { children: "\u8BCA\u65AD\u540D\u79F0" }), _jsx("th", { style: { width: 60 }, children: "\u4E3B\u8BCA" })] }) }), _jsx("tbody", { children: (detailedPatient.currentDiagnoses ?? []).map((d, i) => (_jsxs("tr", { children: [_jsx("td", { style: { textAlign: 'center', color: '#71717a' }, children: i + 1 }), _jsx("td", { className: "mono", children: d.code ?? '—' }), _jsx("td", { className: d.primary ? 'danger' : '', children: _jsx("strong", { children: d.name }) }), _jsx("td", { style: { textAlign: 'center' }, children: d.primary ? '✓' : '' })] }, i))) })] }) }), _jsx(HisBox, { id: "sec-meds", source: "HIS", title: `当前医嘱（长期 ${(detailedPatient.medications ?? []).filter((m) => m.type === 'long_term' && !m.stoppedAt).length}）`, children: _jsxs("table", { className: "his-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { style: { width: 110 }, children: "\u836F\u54C1" }), _jsx("th", { style: { width: 60 }, children: "\u5242\u91CF" }), _jsx("th", { style: { width: 50 }, children: "\u9891\u6B21" }), _jsx("th", { style: { width: 60 }, children: "\u9014\u5F84" }), _jsx("th", { style: { width: 80 }, children: "\u8D77\u59CB" }), _jsx("th", { children: "\u76EE\u7684" })] }) }), _jsx("tbody", { children: (detailedPatient.medications ?? []).filter((m) => !m.stoppedAt).map((m, i) => (_jsxs("tr", { children: [_jsxs("td", { className: m.isHighRisk ? 'danger' : '', children: [_jsx("strong", { children: m.drug }), m.aiFlag === 'high' && _jsx("span", { style: { fontSize: 9, color: '#dc2626', marginLeft: 4 }, children: "\u25CF AI" })] }), _jsx("td", { className: "mono", children: m.dose }), _jsx("td", { className: "mono", children: m.freq }), _jsx("td", { className: "mono", children: m.route }), _jsx("td", { className: "mono", children: new Date(m.startedAt).toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' }) }), _jsx("td", { style: { color: '#71717a' }, children: m.purpose ?? '—' })] }, i))) })] }) }), (detailedPatient.labResults ?? []).map((panel, idx) => (_jsx(HisBox, { source: "LIS", title: `${panel.panel} · ${new Date(panel.measuredAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}${panel.sampleType ? ' · ' + panel.sampleType : ''}`, children: _jsxs("table", { className: "his-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { style: { width: 130 }, children: "\u9879\u76EE" }), _jsx("th", { style: { width: 90 }, children: "\u7B80\u79F0" }), _jsx("th", { style: { width: 110 }, children: "\u7ED3\u679C" }), _jsx("th", { style: { width: 80 }, children: "\u5355\u4F4D" }), _jsx("th", { children: "\u53C2\u8003\u8303\u56F4" })] }) }), _jsx("tbody", { children: panel.items.map((it, i) => (_jsxs("tr", { children: [_jsx("td", { children: it.name }), _jsx("td", { className: "mono", style: { color: '#71717a' }, children: it.shortName ?? '—' }), _jsxs("td", { className: it.flag === 'critical' ? 'danger mono' :
                                                                            it.flag === 'high' ? 'warn mono' :
                                                                                it.flag === 'low' ? 'warn mono' : 'mono', children: [_jsx("strong", { children: it.value }), it.flag === 'high' && ' ↑', it.flag === 'low' && ' ↓', it.flag === 'critical' && ' ↓↓'] }), _jsx("td", { className: "mono", style: { color: '#71717a' }, children: it.unit }), _jsx("td", { className: "mono", style: { color: '#71717a' }, children: it.refLow != null && it.refHigh != null ? `${it.refLow}–${it.refHigh}` :
                                                                            it.refHigh != null ? `≤ ${it.refHigh}` :
                                                                                it.refLow != null ? `≥ ${it.refLow}` : '—' })] }, i))) })] }) }, idx))), (detailedPatient.microbiology ?? []).length > 0 && (_jsxs(HisBox, { id: "sec-micro", source: ["LIS", "Skill"], title: "\u5FAE\u751F\u7269 / \u75C5\u539F\u5B66", children: [_jsxs("table", { className: "his-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { style: { width: 140 }, children: "\u6837\u672C" }), _jsx("th", { style: { width: 80 }, children: "\u65B9\u6CD5" }), _jsx("th", { style: { width: 90 }, children: "\u91C7\u96C6" }), _jsx("th", { children: "\u7ED3\u679C" })] }) }), _jsx("tbody", { children: detailedPatient.microbiology.map((m, i) => (_jsxs("tr", { children: [_jsx("td", { children: _jsx("strong", { children: m.sample }) }), _jsx("td", { children: m.method ?? '—' }), _jsx("td", { className: "mono", children: new Date(m.collectedAt).toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' }) }), _jsx("td", { className: m.result.includes('阳性') || m.result.includes('检出') ? 'danger' : '', children: m.result })] }, i))) })] }), (detailedPatient.microbiology?.[0]?.sensitivity ?? []).length > 0 && (_jsxs("div", { style: { padding: '4px 14px 10px' }, children: [_jsx("div", { style: { fontSize: 10, color: '#71717a', marginBottom: 4 }, children: "BALF mNGS \u836F\u654F" }), _jsx("div", { style: { display: 'flex', flexWrap: 'wrap', gap: 6 }, children: detailedPatient.microbiology[0].sensitivity.map((s, i) => (_jsxs("span", { style: {
                                                                        fontSize: 11, padding: '2px 8px', borderRadius: 4,
                                                                        background: s.result === 'S' ? '#dcfce7' : s.result === 'I' ? '#fef3c7' : '#fee2e2',
                                                                        color: s.result === 'S' ? '#15803d' : s.result === 'I' ? '#a16207' : '#991b1b',
                                                                        fontFamily: "'JetBrains Mono'",
                                                                    }, children: [s.drug, " ", _jsx("strong", { children: s.result })] }, i))) })] }))] })), (detailedPatient.imagings ?? []).length > 0 && (_jsx(HisBox, { id: "sec-imaging", source: "PACS", title: "\u5F71\u50CF / \u68C0\u67E5\u62A5\u544A", children: detailedPatient.imagings.map((img, i) => (_jsxs("div", { style: { padding: '8px 14px', borderBottom: i < detailedPatient.imagings.length - 1 ? '1px dashed #e2e8f0' : 'none' }, children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', marginBottom: 4 }, children: [_jsxs("strong", { style: { fontSize: 12 }, children: [img.type, " \u00B7 ", img.site] }), _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }, children: new Date(img.examinedAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) })] }), _jsx("div", { style: { fontSize: 11, color: '#3f3f46', lineHeight: 1.6 }, children: img.finding }), _jsxs("div", { style: { fontSize: 11, color: '#0f172a', marginTop: 4 }, children: [_jsx("span", { style: { color: '#71717a' }, children: "\u7ED3\u8BBA\u3000" }), _jsx("strong", { children: img.conclusion })] })] }, i))) })), (detailedPatient.progressNotes ?? []).length > 0 && (_jsx(HisBox, { id: "sec-progress", source: "EMR", title: "\u75C5\u7A0B\u8BB0\u5F55", children: detailedPatient.progressNotes.map((n, i) => (_jsxs("div", { style: { padding: '8px 14px', borderBottom: i < detailedPatient.progressNotes.length - 1 ? '1px dashed #e2e8f0' : 'none' }, children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', marginBottom: 4 }, children: [_jsxs("span", { style: { fontSize: 12, fontWeight: 600 }, children: [n.date, " \u00B7 ", _jsx("span", { style: { color: '#2563eb', fontWeight: 500 }, children: n.type })] }), _jsx("span", { style: { fontSize: 11, color: '#71717a' }, children: n.by })] }), _jsx("div", { style: { fontSize: 11, color: '#3f3f46', lineHeight: 1.65 }, children: n.note })] }, i))) })), (detailedPatient.intakeOutput ?? []).length > 0 && (_jsx(HisBox, { id: "sec-io", source: "\u62A4\u7406", title: "\u8FD1\u671F\u51FA\u5165\u91CF", children: _jsxs("table", { className: "his-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { style: { width: 90 }, children: "\u65E5\u671F" }), _jsx("th", { children: "\u5165\u91CF" }), _jsx("th", { children: "\u51FA\u91CF" }), _jsx("th", { children: "\u5C3F\u91CF" }), _jsx("th", { children: "CRRT" }), _jsx("th", { children: "\u5E73\u8861" })] }) }), _jsx("tbody", { children: detailedPatient.intakeOutput.map((io, i) => {
                                                                const bal = io.intake - io.output;
                                                                return (_jsxs("tr", { children: [_jsx("td", { className: "mono", children: io.date }), _jsxs("td", { className: "mono", children: [io.intake, " mL"] }), _jsxs("td", { className: "mono", children: [io.output, " mL"] }), _jsxs("td", { className: "mono", children: [io.urine ?? '—', " mL"] }), _jsx("td", { className: "mono", children: io.crrt ? `${io.crrt} mL` : '—' }), _jsxs("td", { className: `mono ${bal > 0 ? 'warn' : bal < -500 ? 'danger' : ''}`, children: [bal > 0 ? '+' : '', bal, " mL"] })] }, i));
                                                            }) })] }) })), _jsx(HisBox, { id: "sec-ai", source: "AI", title: "AI \u8BC4\u4F30\u7ED3\u8BBA", danger: true, children: _jsxs("div", { style: {
                                                        padding: '10px 14px', fontSize: 12, color: '#3f3f46', lineHeight: 1.7,
                                                    }, children: [_jsx("div", { style: { fontSize: 13, fontWeight: 600, marginBottom: 6, color: '#dc2626' }, children: "\u5BA1\u67E5\u7ED3\u679C\uFF1A\u4E0D\u901A\u8FC7\uFF08\u5242\u91CF\u8FC7\u9AD8\uFF09" }), _jsxs("div", { style: { marginBottom: 4 }, children: [_jsx("span", { style: { color: '#71717a' }, children: "\u8BE6\u8FF0\u3000" }), selected.description] }), _jsxs("div", { children: [_jsx("span", { style: { color: '#71717a' }, children: "\u4F9D\u636E\u3000" }), "Sanford 2024 \u00B7 TDM \u5B9E\u9A8C\u5BA4\u89C4\u5219 v1.2 \u00B7 \u60A3\u8005\u5B9E\u6D4B eGFR"] })] }) }), _jsx(HisBox, { id: "sec-risks", source: "AI", title: "\u98CE\u9669\u70B9\u660E\u7EC6\uFF083 \u9879\uFF09", children: _jsxs("table", { className: "his-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { style: { width: 50 }, children: "\u7B49\u7EA7" }), _jsx("th", { style: { width: 160 }, children: "\u98CE\u9669\u9879" }), _jsx("th", { children: "\u8BF4\u660E" }), _jsx("th", { style: { width: 120 }, children: "\u8BC1\u636E\u6765\u6E90" })] }) }), _jsxs("tbody", { children: [_jsxs("tr", { children: [_jsx("td", { className: "danger", style: { fontWeight: 600, textAlign: 'center' }, children: "\u9AD8" }), _jsx("td", { children: _jsx("strong", { children: "\u5242\u91CF\u8FC7\u9AD8\uFF08CKD 3b\uFF09" }) }), _jsx("td", { children: "\u603B\u65E5\u5242\u91CF 2g\uFF0C\u6309 eGFR 28 \u5E94\u964D\u81F3 1g/\u65E5" }), _jsx("td", { className: "mono", children: "Sanford 2024" })] }), _jsxs("tr", { children: [_jsx("td", { className: "warn", style: { fontWeight: 600, textAlign: 'center' }, children: "\u4E2D" }), _jsx("td", { children: _jsx("strong", { children: "\u9700 TDM \u76D1\u6D4B" }) }), "           ", _jsx("td", { children: "\u7ED9\u836F 24h \u540E\u91C7\u8840\u6D4B\u8C37\u6D53\u5EA6\uFF0C\u76EE\u6807 10-15 mg/L" }), _jsx("td", { className: "mono", children: "TDM \u89C4\u5219 v1.2" })] }), _jsxs("tr", { children: [_jsx("td", { style: { color: '#2563eb', fontWeight: 600, textAlign: 'center' }, children: "\u4F4E" }), _jsx("td", { children: _jsx("strong", { children: "\u6F5C\u5728\u80BE\u6BD2\u6027\u53E0\u52A0" }) }), "          ", _jsx("td", { children: "\u540C\u671F\u544B\u585E\u7C73 20mg bid\uFF0C\u6CE8\u610F\u80BE\u529F\u80FD\u52A8\u6001" }), _jsx("td", { className: "mono", children: "DDI \u5E93" })] })] })] }) }), _jsx(HisBox, { id: "sec-plan", source: "AI", title: "\u836F\u5B66\u5EFA\u8BAE\u5904\u7F6E", children: _jsxs("div", { style: { padding: '10px 14px', fontSize: 12, lineHeight: 1.85, color: '#3f3f46' }, children: [_jsx("div", { style: { fontSize: 13, fontWeight: 600, color: '#2563eb', marginBottom: 6 }, children: "\u5EFA\u8BAE\u65B9\u6848\uFF1A\u4E07\u53E4\u9709\u7D20 1g iv q24h" }), _jsxs("ol", { style: { margin: 0, paddingLeft: 18, color: '#3f3f46' }, children: [_jsx("li", { children: "\u9996\u5242 25 mg/kg\uFF08\u6309 70kg \u8BA1 1.75g\uFF09" }), _jsx("li", { children: "\u7ED9\u836F 24h \u540E\u91C7\u8840\u6D4B\u8C37\u6D53\u5EA6\uFF08\u76EE\u6807 10-15 mg/L\uFF09" }), _jsx("li", { children: "\u6BCF 48h \u590D\u67E5\u80BE\u529F\u80FD\uFF0C\u5FC5\u8981\u65F6\u518D\u8C03\u6574\u5242\u91CF" }), _jsx("li", { children: "\u505C\u7528\u544B\u585E\u7C73\u6216\u6362\u87BA\u5185\u916F\uFF0C\u964D\u4F4E\u80BE\u6BD2\u6027\u53E0\u52A0" })] })] }) }), _jsx(HisBox, { id: "sec-note", title: "\u836F\u5E08\u5BA1\u67E5\u610F\u89C1", children: _jsx(Input.TextArea, { rows: 3, placeholder: "\u5199\u660E\u5BA1\u67E5\u7ED3\u8BBA\uFF08\u9A73\u56DE / \u9000\u6539\u65F6\u5FC5\u586B\uFF0C\u7528\u4E8E\u5F52\u6863\u5BA1\u8BA1\uFF09", style: { background: '#ffffff' } }) })] }), _jsx(SectionNav, { scrollRef: bodyScrollRef, activeId: activeSec })] }), _jsxs("div", { style: {
                                    padding: '10px 14px', flexShrink: 0,
                                    background: '#ffffff',
                                    boxShadow: '0 -4px 12px -8px rgba(15, 23, 42, 0.06)',
                                    display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'flex-end',
                                }, children: [_jsx(Button, { size: "small", icon: _jsx(StopOutlined, {}), style: { color: '#dc2626', borderColor: '#fecaca' }, children: "\u9A73\u56DE" }), _jsx(Button, { size: "small", icon: _jsx(RollbackOutlined, {}), children: "\u9000\u6539" }), _jsx(Button, { size: "small", type: "primary", icon: _jsx(CheckOutlined, {}), onClick: () => {
                                            const idx = filtered.findIndex((t) => t.id === selected.id);
                                            if (idx < filtered.length - 1)
                                                setSelectedId(filtered[idx + 1].id);
                                        }, children: "\u901A\u8FC7" })] })] })) })] }) }));
}
const sourceColor = {
    HIS: '#2563eb',
    LIS: '#7c3aed',
    PACS: '#0891b2',
    EMR: '#0369a1',
    '护理': '#16a34a',
    Skill: '#d97706',
    AI: '#dc2626',
};
function HisBox({ id, title, children, danger, source }) {
    const sources = Array.isArray(source) ? source : source ? [source] : [];
    return (_jsxs("div", { id: id, style: {
            background: '#ffffff',
            borderRadius: 10,
            marginBottom: 10,
            overflow: 'hidden',
            boxShadow: '0 0 0 1px rgba(15, 23, 42, 0.04)',
            scrollMarginTop: 16,
        }, children: [_jsxs("div", { style: {
                    padding: '10px 16px 6px',
                    color: '#0f172a',
                    fontSize: 12, fontWeight: 600,
                    letterSpacing: '0.01em',
                    display: 'flex', alignItems: 'center', gap: 8,
                }, children: [_jsx("span", { style: {
                            width: 3, height: 12,
                            background: danger ? '#dc2626' : '#2563eb',
                            borderRadius: 2,
                        } }), _jsx("span", { style: { flex: 1 }, children: title }), sources.map((s) => (_jsx("span", { style: {
                            fontSize: 9, padding: '1px 6px', borderRadius: 3,
                            background: sourceColor[s] + '14', // 8% opacity
                            color: sourceColor[s],
                            fontFamily: "'JetBrains Mono'", fontWeight: 600, letterSpacing: '0.04em',
                        }, children: s }, s)))] }), children] }));
}
/* 右栏 ToC 导航 —— 点击跳转 + 当前位置高亮 */
const navSections = [
    { id: 'sec-basic', label: '病案首页' },
    { id: 'sec-vitals', label: '入院体征' },
    { id: 'sec-history', label: '病史' },
    { id: 'sec-allergy', label: '过敏' },
    { id: 'sec-diagnosis', label: '诊断' },
    { id: 'sec-meds', label: '当前医嘱' },
    { id: 'sec-micro', label: '微生物' },
    { id: 'sec-imaging', label: '影像' },
    { id: 'sec-progress', label: '病程' },
    { id: 'sec-io', label: '出入量' },
    { id: 'sec-ai', label: 'AI 评估', accent: true },
    { id: 'sec-risks', label: '风险点', accent: true },
    { id: 'sec-plan', label: '建议处置', accent: true },
    { id: 'sec-note', label: '审查意见' },
];
function SectionNav({ scrollRef, activeId }) {
    return (_jsx("div", { style: {
            position: 'absolute',
            top: 60, right: 10, bottom: 16,
            width: 78,
            padding: '6px 0', overflowY: 'auto',
            background: 'rgba(255,255,255,0.22)',
            backdropFilter: 'saturate(180%) blur(16px)',
            WebkitBackdropFilter: 'saturate(180%) blur(16px)',
            borderRadius: 12,
            border: '1px solid rgba(255,255,255,0.4)',
            boxShadow: '0 1px 2px rgba(15,23,42,0.03), 0 6px 20px -12px rgba(15,23,42,0.08)',
            pointerEvents: 'auto',
            zIndex: 5,
        }, children: navSections.map((s) => {
            const active = s.id === activeId;
            return (_jsxs("button", { onClick: () => {
                    const el = scrollRef.current?.querySelector('#' + s.id);
                    if (el && scrollRef.current) {
                        scrollRef.current.scrollTo({ top: el.offsetTop - 8, behavior: 'smooth' });
                    }
                }, style: {
                    width: '100%', padding: '5px 8px 5px 10px',
                    display: 'flex', alignItems: 'center', gap: 6,
                    border: 'none', background: 'transparent', cursor: 'pointer',
                    borderLeft: active ? '2px solid #2563eb' : '2px solid transparent',
                    color: active ? '#2563eb' : (s.accent ? '#3f3f46' : '#71717a'),
                    fontSize: 11, fontWeight: active ? 600 : 400, textAlign: 'left',
                    transition: 'all 120ms',
                }, children: [_jsx("span", { style: {
                            width: 4, height: 4, borderRadius: 2, flexShrink: 0,
                            background: active ? '#2563eb' : (s.accent ? '#d97706' : '#cbd5e1'),
                        } }), s.label] }, s.id));
        }) }));
}
/* 病史长文本行 —— 标签 + 多行 wrap */
function BlockLine({ k, v }) {
    if (!v || v.trim() === '；；' || v.trim() === '')
        return null;
    return (_jsxs("div", { style: { display: 'flex', gap: 10, marginBottom: 6 }, children: [_jsx("span", { style: { width: 64, flexShrink: 0, color: '#71717a', fontSize: 11, paddingTop: 1 }, children: k }), _jsx("span", { style: { flex: 1, color: '#0f172a' }, children: v })] }));
}
/* 信息网格 —— 去单元格 border，靠极浅背景区分 */
function HisGrid({ items, cols = 2 }) {
    const labelW = cols === 2 ? '90px' : '76px';
    return (_jsx("div", { style: {
            display: 'grid',
            gridTemplateColumns: cols === 2
                ? `${labelW} 1fr ${labelW} 1fr`
                : `${labelW} 1fr ${labelW} 1fr ${labelW} 1fr`,
            fontSize: 12,
            padding: '4px 8px 10px',
        }, children: items.map((it, i) => (_jsxs("div", { style: { display: 'contents' }, children: [_jsx("div", { style: {
                        padding: '5px 8px',
                        color: '#71717a', fontSize: 11,
                        whiteSpace: 'nowrap', display: 'flex', alignItems: 'center',
                    }, children: it.k }), _jsx("div", { style: {
                        padding: '5px 8px',
                        color: it.danger ? '#dc2626' : it.warn ? '#d97706' : it.success ? '#16a34a' : '#0f172a',
                        fontWeight: it.bold ? 600 : 400,
                        gridColumn: it.span === 2 ? 'span 3' : undefined,
                        display: 'flex', alignItems: 'center',
                    }, children: it.v ?? '—' })] }, i))) }));
}

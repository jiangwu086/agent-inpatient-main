import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// 审方详情 - 傻瓜化 v2 · 三大按钮决策 + 自动跳下一条 + 完成态
import { Space, Button, Input, message, Tooltip } from 'antd';
import { ArrowLeftOutlined, ArrowUpOutlined, WarningOutlined, LinkOutlined, CheckCircleFilled, CloseCircleFilled, SwapOutlined, BulbOutlined, } from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { prescriptionReviews, patients } from '@/mock';
import { RiskBadge, StatusPill, Surface, KeyValue } from '@/components/ui';
const { TextArea } = Input;
const riskJudgment = (level) => {
    if (level === 'high')
        return { color: '#dc2626', bg: '#fef2f2', label: '不推荐通过', desc: '检测到高风险，建议退改或驳回' };
    if (level === 'medium')
        return { color: '#d97706', bg: '#fffbeb', label: '建议关注', desc: '存在中等风险，请仔细评估' };
    if (level === 'low')
        return { color: '#2563eb', bg: '#eff6ff', label: '可以使用', desc: '低风险，建议关注' };
    return { color: '#16a34a', bg: '#f0fdf4', label: '推荐通过', desc: '未发现问题，可以放心通过' };
};
export default function PrescriptionDetail() {
    const { id } = useParams();
    const navigate = useNavigate();
    const review = prescriptionReviews.find((r) => r.id === Number(id)) ?? prescriptionReviews[0];
    const patient = patients.find((p) => p.id === review.patientId) ?? patients[0];
    // 进度
    const pending = prescriptionReviews.filter((r) => r.reviewStatus === 'pending');
    const idx = pending.findIndex((r) => r.id === review.id);
    const total = pending.length;
    const currentNum = idx + 1;
    const hasNext = idx >= 0 && idx < total - 1;
    const nextId = hasNext ? pending[idx + 1].id : null;
    // AI 推荐的默认决策
    const aiRecommendation = review.aiRiskLevel === 'normal' ? 'approve' : review.aiRiskLevel === 'high' ? 'amend' : 'amend';
    const [decision, setDecision] = useState(aiRecommendation);
    const [note, setNote] = useState('');
    const [showDetail, setShowDetail] = useState(false);
    // 键盘快捷键
    useEffect(() => {
        const handler = (e) => {
            if (e.target?.tagName === 'TEXTAREA')
                return;
            if (e.key === 'y')
                setDecision('approve');
            else if (e.key === 'r')
                setDecision('amend');
            else if (e.key === 'n')
                setDecision('reject');
            else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey))
                submit();
        };
        window.addEventListener('keydown', handler);
        return () => window.removeEventListener('keydown', handler);
    }, [decision]);
    const judgment = riskJudgment(review.aiRiskLevel);
    const submit = () => {
        message.success(`决策已提交 · ${decision === 'approve' ? '通过' : decision === 'amend' ? '退改' : '驳回'}`);
        setTimeout(() => {
            if (hasNext && nextId) {
                navigate(`/prescription-review/${nextId}`);
            }
            else {
                // 全部审完 → 完成页
                navigate('/prescription-review?done=true');
            }
        }, 600);
    };
    return (_jsxs("div", { style: { maxWidth: 1100, margin: '0 auto' }, children: [_jsxs("div", { style: { marginBottom: 16 }, children: [_jsx(Space, { style: { marginBottom: 10 }, children: _jsx(Button, { type: "text", icon: _jsx(ArrowLeftOutlined, {}), onClick: () => navigate('/prescription-review'), children: "\u8FD4\u56DE\u5217\u8868" }) }), _jsxs(Surface, { padding: 16, style: { marginBottom: 0 }, children: [_jsxs("div", { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }, children: [_jsxs("div", { children: [_jsxs("div", { style: { fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#2563eb', marginBottom: 4 }, children: ["\u4F60\u6B63\u5728\u5BA1\u67E5 \u00B7 \u7B2C ", currentNum, " / ", total, " \u6761"] }), _jsxs("div", { style: { fontSize: 16, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }, children: [patient.name, " \u00B7 \u5E8A ", patient.bedNo, " \u00B7 ", patient.deptName] })] }), _jsx(Space, { size: 8, children: _jsx(Tooltip, { title: "\u952E\u76D8\u5FEB\u6377\u952E", children: _jsxs(Space, { size: 4, style: { fontSize: 11, color: '#a1a1aa' }, children: [_jsx("kbd", { children: "y" }), " \u901A\u8FC7 ", _jsx("kbd", { children: "r" }), " \u9000\u6539 ", _jsx("kbd", { children: "n" }), " \u9A73\u56DE"] }) }) })] }), _jsx("div", { style: { height: 4, background: '#f4f4f5', borderRadius: 2, overflow: 'hidden' }, children: _jsx("div", { style: {
                                        width: `${(currentNum / total) * 100}%`,
                                        height: '100%',
                                        background: '#2563eb',
                                        transition: 'width 400ms cubic-bezier(0.2,0.8,0.2,1)',
                                    } }) }), _jsxs("div", { style: { marginTop: 6, display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#71717a' }, children: [_jsxs("span", { style: { fontFamily: "'JetBrains Mono'" }, children: ["\u5DF2\u5BA1 ", currentNum - 1] }), _jsxs("span", { style: { fontFamily: "'JetBrains Mono'" }, children: ["\u8FD8\u5269 ", total - currentNum, " \u6761"] })] })] })] }), _jsxs("div", { style: {
                    marginBottom: 16, padding: '20px 24px',
                    background: judgment.bg,
                    border: `1px solid ${judgment.color}33`,
                    borderLeft: `4px solid ${judgment.color}`,
                    borderRadius: 8,
                }, children: [_jsx("div", { style: { fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: judgment.color, marginBottom: 8 }, children: "AI \u5BA1\u67E5\u7ED3\u8BBA" }), _jsx("div", { style: { fontSize: 22, fontWeight: 600, color: judgment.color, letterSpacing: '-0.02em', marginBottom: 8 }, children: judgment.label }), _jsxs("div", { style: { fontSize: 14, color: '#3f3f46', lineHeight: 1.6, marginBottom: 12 }, children: [_jsxs("strong", { children: [review.drugName, " ", review.dosageText] }), " \u00B7 ", judgment.desc] }), review.aiSuggestion && (_jsxs("div", { style: {
                            display: 'flex', alignItems: 'flex-start', gap: 10,
                            padding: '12px 14px', background: '#ffffff', borderRadius: 6,
                            border: `1px dashed ${judgment.color}66`,
                        }, children: [_jsx(BulbOutlined, { style: { color: judgment.color, fontSize: 18, marginTop: 1, flexShrink: 0 } }), _jsxs("div", { children: [_jsx("div", { style: { fontSize: 11, fontWeight: 600, color: judgment.color, marginBottom: 4 }, children: "AI \u5EFA\u8BAE\u65B9\u6848" }), _jsx("div", { style: { fontSize: 14, color: '#09090b', fontWeight: 500 }, children: review.aiSuggestion })] })] }))] }), _jsxs(Surface, { padding: 20, style: { marginBottom: 16 }, children: [_jsx("div", { style: { fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 14 }, children: "\u4F60\u7684\u51B3\u7B56 \u00B7 \u70B9\u51FB\u4E0B\u65B9\u4EFB\u4E00\u6309\u94AE" }), _jsxs("div", { style: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 16 }, children: [_jsx(DecisionButton, { active: decision === 'approve', recommended: aiRecommendation === 'approve', color: "#16a34a", bg: "#f0fdf4", icon: _jsx(CheckCircleFilled, {}), label: "\u901A\u8FC7", shortcut: "y", desc: "\u533B\u5631\u5408\u7406\uFF0C\u901A\u8FC7\u5BA1\u67E5", onClick: () => setDecision('approve') }), _jsx(DecisionButton, { active: decision === 'amend', recommended: aiRecommendation === 'amend', color: "#d97706", bg: "#fffbeb", icon: _jsx(SwapOutlined, {}), label: "\u9000\u6539", shortcut: "r", desc: "\u6309 AI \u5EFA\u8BAE\u4FEE\u6539\u540E\u91CD\u65B0\u63D0\u4EA4", onClick: () => setDecision('amend') }), _jsx(DecisionButton, { active: decision === 'reject', recommended: false, color: "#dc2626", bg: "#fef2f2", icon: _jsx(CloseCircleFilled, {}), label: "\u9A73\u56DE", shortcut: "n", desc: "\u533B\u5631\u4E0D\u5408\u7406\uFF0C\u62D2\u7EDD\u6267\u884C", onClick: () => setDecision('reject') })] }), _jsxs("div", { style: { marginBottom: 16 }, children: [_jsxs("div", { style: { fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 6 }, children: ["\u5907\u6CE8 ", decision !== 'approve' && _jsx("span", { style: { color: '#dc2626', textTransform: 'none', letterSpacing: 0 }, children: "\u00B7 \u5FC5\u586B" })] }), _jsx(TextArea, { value: note, onChange: (e) => setNote(e.target.value), rows: 2, placeholder: decision === 'approve' ? '可选，添加备注...' : decision === 'amend' ? '请说明退改原因，将随消息推送给医师' : '请说明驳回原因（必填）' })] }), _jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, children: [_jsxs("span", { style: { fontSize: 11, color: '#a1a1aa' }, children: ["\u63D0\u4EA4\u540E\u81EA\u52A8\u8DF3\u8F6C ", hasNext ? `下一条 (#${nextId})` : '完成页', " \u00B7 \u5FEB\u6377\u952E ", _jsx("kbd", { children: "\u2318 Enter" })] }), _jsxs(Button, { type: "primary", size: "large", onClick: submit, disabled: decision !== 'approve' && !note.trim(), style: {
                                    height: 44,
                                    padding: '0 32px',
                                    fontWeight: 600,
                                    background: decision === 'approve' ? '#16a34a' : decision === 'amend' ? '#d97706' : '#dc2626',
                                    border: 'none',
                                }, children: ["\u63D0\u4EA4 \u00B7 ", decision === 'approve' ? '通过' : decision === 'amend' ? '退改' : '驳回', hasNext ? ' & 下一条' : ''] })] })] }), _jsxs(Surface, { padding: 0, children: [_jsxs("div", { onClick: () => setShowDetail(!showDetail), style: {
                            padding: '12px 20px',
                            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                            cursor: 'pointer',
                            borderBottom: showDetail ? '1px solid rgba(9,9,11,0.06)' : 'none',
                            transition: 'background 100ms cubic-bezier(0.2,0.8,0.2,1)',
                        }, onMouseEnter: (e) => { e.currentTarget.style.background = '#fafaf9'; }, onMouseLeave: (e) => { e.currentTarget.style.background = 'transparent'; }, children: [_jsxs("div", { children: [_jsx("div", { style: { fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a' }, children: "\u8BE6\u7EC6\u4FE1\u606F" }), _jsx("div", { style: { fontSize: 12, color: '#a1a1aa', marginTop: 2 }, children: showDetail ? '点击折叠' : '点击展开 · 患者档案 / AI 详细依据 / 用药史' })] }), _jsx("span", { style: { color: '#71717a', fontFamily: "'JetBrains Mono'", fontSize: 18 }, children: showDetail ? '▴' : '▾' })] }), showDetail && (_jsxs("div", { style: { padding: 20, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }, children: [_jsxs("div", { children: [_jsx("div", { style: { fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#2563eb', marginBottom: 12 }, children: "\u60A3\u8005\u6863\u6848" }), _jsxs("div", { style: {
                                            padding: '12px 14px', background: '#fef3c7', borderRadius: 6,
                                            border: '1px solid #fde68a', marginBottom: 14,
                                        }, children: [_jsx("div", { style: { fontSize: 11, fontWeight: 600, color: '#92400e', marginBottom: 4 }, children: "\u672C\u6B21\u533B\u5631" }), _jsx("div", { style: { fontSize: 16, fontWeight: 600, color: '#09090b' }, children: review.drugName }), _jsxs("div", { style: { fontFamily: "'JetBrains Mono'", fontSize: 13, color: '#09090b', marginTop: 4 }, children: [review.dosageText, " \u00D7 7d"] }), _jsxs("div", { style: { marginTop: 6, fontSize: 11, color: '#92400e' }, children: ["\u5F00\u65B9 ", review.prescriberName, " \u00B7 ", new Date(review.submittedAt).toLocaleString('zh-CN')] })] }), _jsx(KeyValue, { label: "\u4E3B\u8BCA", children: patient.primaryDiagnosis }), _jsxs(KeyValue, { label: "\u5E74\u9F84/\u6027\u522B", mono: true, children: [patient.age, " \u00B7 ", patient.gender === 'male' ? '男' : '女'] }), _jsxs(KeyValue, { label: "\u4F53\u91CD/\u8EAB\u9AD8", mono: true, children: [patient.weightKg, "kg / ", patient.heightCm, "cm"] }), _jsxs(KeyValue, { label: "\u5165\u9662\u5929\u6570", mono: true, children: [patient.lengthOfStayDays, " \u5929"] }), _jsxs("div", { style: { marginTop: 14, marginBottom: 10 }, children: [_jsx("div", { style: { fontSize: 11, color: '#71717a', letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 6 }, children: "\u8FC7\u654F\u53F2" }), _jsx(Space, { size: 4, wrap: true, children: patient.allergies?.length ? patient.allergies.map((a) => _jsx(StatusPill, { tone: "danger", children: a }, a)) : _jsx("span", { style: { fontSize: 12, color: '#a1a1aa' }, children: "\u65E0" }) })] }), _jsxs("div", { style: { marginBottom: 10 }, children: [_jsx("div", { style: { fontSize: 11, color: '#71717a', letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 6 }, children: "\u5173\u952E\u68C0\u9A8C" }), _jsxs("div", { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, fontSize: 12 }, children: [_jsxs("div", { children: ["eGFR: ", _jsxs("strong", { style: { color: '#dc2626', fontFamily: "'JetBrains Mono'" }, children: ["28 ml/min ", _jsx(WarningOutlined, { style: { fontSize: 10 } })] })] }), _jsxs("div", { children: ["Scr: ", _jsxs("strong", { style: { fontFamily: "'JetBrains Mono'" }, children: ["285 ", _jsx(ArrowUpOutlined, { style: { fontSize: 10 } })] })] }), _jsxs("div", { children: ["K+: ", _jsxs("strong", { style: { color: '#d97706', fontFamily: "'JetBrains Mono'" }, children: ["5.1 ", _jsx(ArrowUpOutlined, { style: { fontSize: 10 } })] })] }), _jsxs("div", { children: ["Hb: ", _jsx("strong", { style: { fontFamily: "'JetBrains Mono'" }, children: "128 g/L" })] })] })] }), _jsx(Button, { size: "small", block: true, onClick: () => navigate(`/patients/${patient.id}`), children: "\u67E5\u770B\u5B8C\u6574\u60A3\u8005\u6863\u6848 \u2192" })] }), _jsxs("div", { children: [_jsxs("div", { style: { fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#2563eb', marginBottom: 12 }, children: ["AI \u8BE6\u7EC6\u53D1\u73B0 \u00B7 ", review.aiFindings.length, " \u6761"] }), review.aiFindings.map((f, i) => (_jsxs("div", { style: {
                                            marginBottom: 10,
                                            border: '1px solid rgba(9,9,11,0.08)',
                                            borderLeft: `3px solid ${f.level === 'high' ? '#dc2626' : f.level === 'medium' ? '#d97706' : '#2563eb'}`,
                                            borderRadius: 4,
                                            padding: 12,
                                            background: f.level === 'high' ? '#fef2f2' : f.level === 'medium' ? '#fffbeb' : '#eff6ff',
                                        }, children: [_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }, children: [_jsx(RiskBadge, { level: f.level }), _jsx("strong", { style: { fontSize: 13, color: '#09090b' }, children: f.title })] }), _jsx("div", { style: { fontSize: 12, color: '#3f3f46', lineHeight: 1.65, marginBottom: 8 }, children: f.detail }), f.evidence && (_jsxs("div", { style: { background: '#ffffff', padding: 8, borderRadius: 3, fontSize: 11, color: '#475569', borderLeft: '2px solid #2563eb' }, children: [_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }, children: [_jsx(LinkOutlined, { style: { color: '#2563eb', fontSize: 11 } }), _jsx("strong", { children: f.evidence.source }), f.evidence.page && _jsxs("span", { style: { color: '#94a3b8', fontFamily: "'JetBrains Mono'" }, children: ["p.", f.evidence.page] })] }), _jsxs("div", { style: { fontStyle: 'italic', paddingLeft: 18 }, children: ["\"", f.evidence.quote, "\""] })] }))] }, i))), _jsx("div", { style: { marginTop: 14, fontSize: 11, color: '#a1a1aa', textAlign: 'right' }, children: "\u751F\u6210\u8017\u65F6 2.3s \u00B7 \u6297\u83CC\u836F\u7269\u5BA1\u67E5 v3.2 \u00B7 Qwen2.5-32B" })] })] }))] })] }));
}
// ========== 决策大按钮 ==========
function DecisionButton({ active, recommended, color, bg, icon, label, shortcut, desc, onClick, }) {
    return (_jsxs("div", { onClick: onClick, style: {
            position: 'relative',
            padding: '18px 16px',
            background: active ? bg : '#ffffff',
            border: active ? `2px solid ${color}` : '2px solid rgba(9,9,11,0.08)',
            borderRadius: 8,
            cursor: 'pointer',
            transition: 'all 140ms cubic-bezier(0.2,0.8,0.2,1)',
        }, onMouseEnter: (e) => {
            if (!active) {
                e.currentTarget.style.borderColor = color + '66';
                e.currentTarget.style.background = bg;
            }
        }, onMouseLeave: (e) => {
            if (!active) {
                e.currentTarget.style.borderColor = 'rgba(9,9,11,0.08)';
                e.currentTarget.style.background = '#ffffff';
            }
        }, children: [recommended && (_jsx("div", { style: {
                    position: 'absolute', top: -1, right: -1,
                    background: color, color: '#ffffff',
                    fontSize: 10, fontWeight: 600, letterSpacing: '0.05em',
                    padding: '2px 8px', borderRadius: '0 6px 0 6px',
                }, children: "AI \u63A8\u8350" })), _jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }, children: [_jsx("span", { style: { fontSize: 20, color }, children: icon }), _jsx("span", { style: { fontSize: 16, fontWeight: 600, color: active ? color : '#09090b' }, children: label }), _jsx("kbd", { style: { marginLeft: 'auto' }, children: shortcut })] }), _jsx("div", { style: { fontSize: 12, color: '#71717a', lineHeight: 1.5 }, children: desc })] }));
}

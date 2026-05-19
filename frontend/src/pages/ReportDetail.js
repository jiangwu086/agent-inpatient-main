import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Space, Button, Table } from 'antd';
import { ArrowLeftOutlined, PrinterOutlined, DownloadOutlined, ShareAltOutlined, EditOutlined, } from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { reports } from '@/mock';
import { Surface, StatusPill, RiskBadge, KeyValue, HR } from '@/components/ui';
const moduleScores = [
    { module: '用药安全性', score: 85, status: '良好', tone: 'success', risks: 1, suggestions: 2 },
    { module: '治疗有效性', score: 92, status: '优秀', tone: 'success', risks: 0, suggestions: 1 },
    { module: '经济性', score: 78, status: '一般', tone: 'warning', risks: 0, suggestions: 3 },
    { module: '依从性', score: 80, status: '良好', tone: 'success', risks: 1, suggestions: 1 },
    { module: '相互作用', score: 65, status: '关注', tone: 'warning', risks: 2, suggestions: 4 },
];
const findings = [
    {
        severity: 'high',
        title: '万古霉素剂量过高',
        body: '患者 eGFR 28 ml/min (CKD4)，当前医嘱万古霉素 1g q12h iv 剂量偏高。',
        evidence: { source: '《抗微生物指南》2024 版', page: 142, quote: '严重肾功能不全患者需调整剂量为 q24h 给药' },
        suggestion: '调整为 1g q24h iv，第 3 剂前测谷浓度（目标 15-20 μg/mL）',
    },
    {
        severity: 'medium',
        title: '阿托伐他汀 + 红霉素相互作用',
        body: 'CYP3A4 抑制相互作用，可能增加他汀类血药浓度致横纹肌溶解风险。',
        evidence: { source: '《临床药物相互作用手册》', quote: '强效 CYP3A4 抑制剂与他汀类联用应慎重' },
        suggestion: '替换为克拉霉素或减量阿托伐他汀至 10mg qn',
    },
];
export default function ReportDetail() {
    const { id } = useParams();
    const navigate = useNavigate();
    const report = reports.find((r) => r.id === Number(id)) ?? reports[0];
    return (_jsxs("div", { style: { maxWidth: 980, margin: '0 auto' }, children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }, children: [_jsxs(Space, { size: 12, children: [_jsx(Button, { type: "text", icon: _jsx(ArrowLeftOutlined, {}), onClick: () => navigate('/reports'), children: "\u8FD4\u56DE\u62A5\u544A\u4E2D\u5FC3" }), _jsx(StatusPill, { tone: "success", dot: true, children: "\u5DF2\u53D1\u5E03" })] }), _jsxs(Space, { children: [_jsx(Button, { icon: _jsx(PrinterOutlined, {}), children: "\u6253\u5370" }), _jsx(Button, { icon: _jsx(DownloadOutlined, {}), children: "\u4E0B\u8F7D PDF" }), _jsx(Button, { icon: _jsx(ShareAltOutlined, {}), children: "\u5206\u4EAB" }), _jsx(Button, { type: "primary", icon: _jsx(EditOutlined, {}), children: "\u7F16\u8F91" })] })] }), _jsxs(Surface, { padding: 48, style: { minHeight: '75vh', boxShadow: '0 8px 32px rgba(15, 23, 42, 0.06)' }, children: [_jsxs("div", { style: { textAlign: 'center', marginBottom: 8 }, children: [_jsx("div", { style: {
                                    fontSize: 11, fontWeight: 600, letterSpacing: '0.2em', textTransform: 'uppercase',
                                    color: '#2563eb', marginBottom: 10,
                                }, children: "\u836F\u5B66\u8BC4\u4F30\u62A5\u544A" }), _jsx("h1", { style: {
                                    margin: 0, fontSize: 28, fontWeight: 600, letterSpacing: '-0.025em',
                                    color: '#0f172a', lineHeight: 1.25,
                                }, children: report.title }), _jsxs("div", { style: { marginTop: 8, fontSize: 12, color: '#64748b' }, children: ["\u7531\u667A\u80FD\u4F53 ", _jsx("strong", { style: { color: '#0f172a' }, children: report.agentName }), " \u751F\u6210 \u00B7", ' ', new Date(report.createdAt).toLocaleString('zh-CN')] })] }), _jsx(HR, {}), _jsxs("div", { style: { marginBottom: 28 }, children: [_jsx(SectionHeading, { no: "01", title: "\u9879\u76EE\u57FA\u672C\u4FE1\u606F" }), _jsx("div", { style: {
                                    background: '#fafaf9', padding: '20px 24px', borderRadius: 8,
                                    border: '1px solid #e2e8f0', marginTop: 16,
                                }, children: _jsxs("div", { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 32px' }, children: [_jsxs(KeyValue, { label: "\u62A5\u544A\u7F16\u53F7", mono: true, children: ["RPT-", report.id] }), _jsx(KeyValue, { label: "\u751F\u6210\u65F6\u95F4", mono: true, children: new Date(report.createdAt).toLocaleString('zh-CN') }), _jsx(KeyValue, { label: "\u667A\u80FD\u4F53", children: report.agentName }), _jsx(KeyValue, { label: "\u7248\u672C", mono: true, children: "v3.2" }), report.patientName && _jsx(KeyValue, { label: "\u60A3\u8005", children: report.patientName }), report.cohortName && _jsx(KeyValue, { label: "\u7FA4\u7EC4", children: report.cohortName }), _jsx(KeyValue, { label: "\u521B\u5EFA\u4EBA", children: report.creatorName }), _jsx(KeyValue, { label: "\u79D1\u5BA4", children: report.deptName }), _jsx(KeyValue, { label: "\u53D1\u5E03\u72B6\u6001", children: "\u5DF2\u53D1\u5E03" }), _jsx(KeyValue, { label: "\u53D1\u5E03\u65F6\u95F4", mono: true, children: report.publishedAt ? new Date(report.publishedAt).toLocaleString('zh-CN') : '—' })] }) })] }), _jsxs("div", { style: { marginBottom: 28 }, children: [_jsx(SectionHeading, { no: "02", title: "\u603B\u4F53\u8BC4\u4F30" }), _jsxs("div", { style: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginTop: 16 }, children: [_jsx(MetricBig, { label: "\u7EFC\u5408\u5F97\u5206", value: "80", tone: "info", sublabel: "\u826F\u597D" }), _jsx(MetricBig, { label: "\u98CE\u9669\u9879", value: "4", tone: "warning", sublabel: "\u9700\u5173\u6CE8" }), _jsx(MetricBig, { label: "\u4F18\u5316\u5EFA\u8BAE", value: "11", tone: "success", sublabel: "\u5DF2\u63D0\u4F9B" })] })] }), _jsxs("div", { style: { marginBottom: 28 }, children: [_jsx(SectionHeading, { no: "03", title: "\u6A21\u5757\u8BC4\u4F30" }), _jsx(Table, { size: "middle", pagination: false, dataSource: moduleScores, rowKey: "module", style: { marginTop: 16, border: '1px solid #e2e8f0', borderRadius: 8, overflow: 'hidden' }, columns: [
                                    { title: '评估模块', dataIndex: 'module', render: (v) => _jsx("strong", { style: { fontSize: 13 }, children: v }) },
                                    {
                                        title: '得分', dataIndex: 'score', width: 220,
                                        render: (v, r) => (_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 12 }, children: [_jsx("div", { style: {
                                                        flex: 1, height: 6, background: '#f1f5f9', borderRadius: 3, position: 'relative', overflow: 'hidden',
                                                    }, children: _jsx("div", { style: {
                                                            position: 'absolute', inset: 0, width: `${v}%`,
                                                            background: r.tone === 'warning' ? '#f59e0b' : '#2563eb',
                                                            transition: 'width 600ms cubic-bezier(0.2,0.8,0.2,1)',
                                                        } }) }), _jsxs("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 12, fontWeight: 600, color: '#0f172a', minWidth: 40, textAlign: 'right' }, children: [v, "/100"] })] })),
                                    },
                                    { title: '状态', dataIndex: 'status', width: 90, render: (v, r) => _jsx(StatusPill, { tone: r.tone, children: v }) },
                                    { title: '风险', dataIndex: 'risks', width: 80, render: (v) => v > 0 ? _jsx(StatusPill, { tone: "danger", children: v }) : _jsx("span", { style: { color: '#94a3b8' }, children: "\u2014" }) },
                                    { title: '建议', dataIndex: 'suggestions', width: 80, render: (v) => v > 0 ? _jsx(StatusPill, { tone: "neutral", children: v }) : _jsx("span", { style: { color: '#94a3b8' }, children: "\u2014" }) },
                                ] })] }), _jsxs("div", { style: { marginBottom: 28 }, children: [_jsx(SectionHeading, { no: "04", title: "\u5173\u952E\u53D1\u73B0" }), findings.map((f, i) => (_jsxs("div", { style: {
                                    marginTop: 16,
                                    border: '1px solid #e2e8f0',
                                    borderLeft: `3px solid ${f.severity === 'high' ? '#b91c1c' : '#b45309'}`,
                                    borderRadius: 6, padding: '16px 20px', background: '#fff',
                                }, children: [_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }, children: [_jsxs("span", { style: {
                                                    fontFamily: "'JetBrains Mono'", fontSize: 11, fontWeight: 600,
                                                    color: '#94a3b8', letterSpacing: '0.05em',
                                                }, children: ["FINDING \u00B7 ", String(i + 1).padStart(2, '0')] }), _jsx(RiskBadge, { level: f.severity }), _jsx("h4", { style: { margin: 0, fontSize: 15, fontWeight: 600, color: '#0f172a' }, children: f.title })] }), _jsx("p", { style: { margin: '0 0 12px', color: '#475569', fontSize: 13, lineHeight: 1.7 }, children: f.body }), _jsxs("div", { style: {
                                            background: '#f8fafc', borderLeft: '2px solid #2563eb', padding: '10px 14px',
                                            fontSize: 12, color: '#475569', marginBottom: 12, borderRadius: '0 4px 4px 0',
                                        }, children: [_jsx("div", { style: { fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#2563eb', marginBottom: 4 }, children: "EVIDENCE" }), _jsx("strong", { style: { color: '#0f172a' }, children: f.evidence.source }), f.evidence.page && _jsxs("span", { style: { fontFamily: "'JetBrains Mono'", color: '#64748b' }, children: [" \u00B7 p.", f.evidence.page] }), _jsxs("div", { style: { marginTop: 4, fontStyle: 'italic' }, children: ["\"", f.evidence.quote, "\""] })] }), _jsxs("div", { style: { display: 'flex', alignItems: 'flex-start', gap: 8 }, children: [_jsx(StatusPill, { tone: "success", children: "\u5EFA\u8BAE" }), _jsx("span", { style: { fontSize: 13, color: '#0f172a', lineHeight: 1.7 }, children: f.suggestion })] })] }, i)))] }), _jsxs("div", { style: { marginBottom: 28 }, children: [_jsx(SectionHeading, { no: "05", title: "\u4F18\u5316\u5EFA\u8BAE" }), _jsx("div", { style: { marginTop: 16 }, children: [
                                    { cat: '安全性', items: ['立即调整万古霉素为 1g q24h iv', '替换红霉素为克拉霉素或减量阿托伐他汀'] },
                                    { cat: '经济性', items: ['阿托伐他汀替换为基药通用名厂家产品（年节约 ¥600）', '提前出院教育减少住院日'] },
                                    { cat: '依从性', items: ['出院教育采用图文形式', '第 7 天电话随访 + 第 30 天复诊提醒', '建议家属参与教育'] },
                                ].map((g) => (_jsxs("div", { style: { marginBottom: 18 }, children: [_jsx("div", { style: {
                                                fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase',
                                                color: '#2563eb', marginBottom: 8,
                                            }, children: g.cat }), _jsx("ul", { style: { margin: 0, paddingLeft: 0, listStyle: 'none' }, children: g.items.map((item, i) => (_jsxs("li", { style: {
                                                    display: 'flex', gap: 10, padding: '8px 0', borderBottom: '1px dashed #f1f5f9',
                                                    fontSize: 13, color: '#0f172a', lineHeight: 1.6,
                                                }, children: [_jsx("span", { style: {
                                                            fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#94a3b8',
                                                            minWidth: 28, paddingTop: 2,
                                                        }, children: String(i + 1).padStart(2, '0') }), _jsx("span", { children: item })] }, i))) })] }, g.cat))) })] }), _jsxs("div", { style: { marginBottom: 28 }, children: [_jsx(SectionHeading, { no: "06", title: "\u7ED3\u8BBA" }), _jsxs("div", { style: {
                                    marginTop: 16, padding: '20px 24px', background: '#0f172a', color: '#cbd5e1',
                                    borderRadius: 8, lineHeight: 1.75,
                                }, children: [_jsx("div", { style: {
                                            fontSize: 11, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase',
                                            color: '#93c5fd', marginBottom: 8,
                                        }, children: "CONCLUSION" }), _jsxs("p", { style: { margin: 0, fontSize: 14 }, children: ["\u60A3\u8005\u76EE\u524D\u6CBB\u7597\u65B9\u6848 ", _jsx("strong", { style: { color: '#fff' }, children: "\u57FA\u672C\u5408\u7406" }), "\uFF0C\u4F46\u9700\u5173\u6CE8 2 \u5904\u7528\u836F\u5B89\u5168\u98CE\u9669\uFF08\u4E07\u53E4\u9709\u7D20\u5242\u91CF\u3001\u963F\u6258\u4F10\u4ED6\u6C40\u76F8\u4E92\u4F5C\u7528\uFF09\u3002 \u5EFA\u8BAE\u7ACB\u5373\u8C03\u6574\u4E07\u53E4\u9709\u7D20\u4E3A 1g q24h iv \u5E76\u542F\u52A8 TDM \u76D1\u6D4B\uFF1B\u8003\u8651\u66FF\u6362\u7EA2\u9709\u7D20\u4E3A\u514B\u62C9\u9709\u7D20\u3002 \u51FA\u9662\u540E\u9700\u91CD\u70B9\u968F\u8BBF\u60A3\u8005\u80BE\u529F\u80FD\u6062\u590D\u60C5\u51B5\u548C\u6297\u8840\u5C0F\u677F\u7528\u836F\u4F9D\u4ECE\u6027\u3002"] })] })] }), _jsx(HR, {}), _jsx("div", { style: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 32, marginTop: 28 }, children: [
                            { role: '报告生成', name: report.creatorName },
                            { role: '审核药师', name: '王主任药师' },
                            { role: '签发日期', name: new Date(report.publishedAt ?? report.createdAt).toLocaleDateString('zh-CN') },
                        ].map((s) => (_jsxs("div", { children: [_jsx("div", { style: {
                                        fontSize: 10, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase',
                                        color: '#94a3b8', marginBottom: 8,
                                    }, children: s.role }), _jsx("div", { style: { fontSize: 14, color: '#0f172a', fontWeight: 500, paddingBottom: 8, borderBottom: '1px solid #0f172a' }, children: s.name })] }, s.role))) }), _jsxs("div", { style: {
                            marginTop: 32, padding: '12px 16px', background: '#fafaf9', borderRadius: 6,
                            fontSize: 11, color: '#94a3b8', lineHeight: 1.7,
                        }, children: ["\u672C\u62A5\u544A\u7531 \u9662\u5185 AI \u7CFB\u7EDF - \u667A\u80FD\u4F53 ", _jsx("strong", { children: report.agentName }), " \u81EA\u52A8\u751F\u6210\uFF0C\u5E76\u7ECF\u836F\u5E08\u4EBA\u5DE5\u5BA1\u6838\u3002\u62A5\u544A\u5185\u5BB9\u4EC5\u4F9B\u4E34\u5E8A\u53C2\u8003\uFF0C\u6700\u7EC8\u8BCA\u7597\u51B3\u7B56\u7531\u4E3B\u6CBB\u533B\u5E08/\u836F\u5E08\u8D1F\u8D23\u3002 \u62A5\u544A\u7F16\u53F7 ", _jsxs("code", { style: { fontFamily: "'JetBrains Mono'", color: '#475569' }, children: ["RPT-", report.id] }), "\uFF0C\u53EF\u901A\u8FC7\u5BA1\u8BA1\u65E5\u5FD7\u8FFD\u6EAF\u751F\u6210\u8FC7\u7A0B\u3002"] })] })] }));
}
function SectionHeading({ no, title }) {
    return (_jsxs("div", { style: { display: 'flex', alignItems: 'baseline', gap: 12 }, children: [_jsxs("span", { style: {
                    fontFamily: "'JetBrains Mono'", fontSize: 11, fontWeight: 600, color: '#2563eb',
                    letterSpacing: '0.1em',
                }, children: ["\u00A7 ", no] }), _jsx("h3", { style: { margin: 0, fontSize: 18, fontWeight: 600, color: '#0f172a', letterSpacing: '-0.01em' }, children: title }), _jsx("div", { style: { flex: 1, height: 1, background: '#e2e8f0', alignSelf: 'center', marginLeft: 6 } })] }));
}
function MetricBig({ label, value, tone, sublabel }) {
    const colors = { success: '#15803d', warning: '#b45309', danger: '#b91c1c', info: '#0369a1' };
    return (_jsxs("div", { style: {
            padding: '20px 24px', background: '#fff', border: '1px solid #e2e8f0', borderRadius: 8,
            borderTop: `3px solid ${colors[tone]}`,
        }, children: [_jsx("div", { style: {
                    fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase',
                    color: '#64748b', marginBottom: 12,
                }, children: label }), _jsx("div", { style: {
                    fontFamily: "'JetBrains Mono'", fontSize: 40, fontWeight: 600, lineHeight: 1,
                    letterSpacing: '-0.03em', color: colors[tone], fontVariantNumeric: 'tabular-nums',
                }, children: value }), _jsx("div", { style: { marginTop: 10, fontSize: 12, color: '#64748b' }, children: sublabel })] }));
}

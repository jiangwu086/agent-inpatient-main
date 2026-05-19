import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
// 群组详情页 v1
import { Button, Tabs, Table, Space, Avatar, Popconfirm, Tooltip, message } from 'antd';
import { ArrowLeftOutlined, ApartmentOutlined, SnippetsOutlined, EditOutlined, PlayCircleOutlined, BellOutlined, ReloadOutlined, DeleteOutlined, RightOutlined, } from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { useState } from 'react';
import { cohorts, cohortAgentRuns } from '@/mock/cohorts';
import { patients } from '@/mock';
import { StatusPill, RiskBadge, Surface } from '@/components/ui';
const opLabel = {
    eq: '等于', neq: '不等于', in: '属于', notIn: '不属于', contains: '包含',
    gt: '大于', gte: '≥', lt: '小于', lte: '≤', between: '之间', exists: '存在',
};
const fieldLabel = {
    dept: '科室', ward: '病区', diagnosis: '诊断', medication: '在用医嘱',
    lab: '化验值', age: '年龄', gender: '性别', stayDays: '住院天数',
    riskLevel: '风险等级', allergy: '过敏', tag: '标签',
    attendingPhysician: '主治医师', admittedWithin: '入院 N 小时内',
};
function fmtTime(s) {
    return new Date(s).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}
// pseudo matcher：基于 rule.conditions 简单 filter patients
function pseudoMatch(cohortId) {
    const cohort = cohorts.find((c) => c.id === cohortId);
    if (!cohort)
        return [];
    let result = patients.slice();
    if (cohort.rule) {
        for (const c of cohort.rule.conditions) {
            if (c.field === 'dept') {
                result = result.filter((p) => p.deptName.includes(String(c.value)));
            }
            else if (c.field === 'medication') {
                result = result.filter((p) => (p.medications ?? []).some((m) => String(m.drug ?? m.drugName ?? '').includes(String(c.value)))
                    || (p.currentMedications ?? []).some((m) => String(m.drugName ?? '').includes(String(c.value))));
            }
            else if (c.field === 'lab' && c.fieldDetail === 'eGFR') {
                result = result.filter((p) => (p.egfr ?? 999) < (typeof c.value === 'number' ? c.value : 60));
            }
            else if (c.field === 'age') {
                const v = typeof c.value === 'number' ? c.value : Number(c.value);
                if (c.op === 'gte')
                    result = result.filter((p) => p.age >= v);
            }
            else if (c.field === 'riskLevel') {
                const map = { '高危': 'high', '中危': 'medium', '关注': 'low', '正常': 'normal' };
                result = result.filter((p) => p.riskLevel === map[String(c.value)]);
            }
            else if (c.field === 'allergy') {
                result = result.filter((p) => (p.allergies?.length ?? 0) > 0);
            }
        }
    }
    // 控制数量按 memberCount 截断（但不超过实际 patients 数）
    if (result.length === 0)
        result = patients.slice(0, 3);
    return result.slice(0, cohort.memberCount);
}
export default function CohortDetail() {
    const { id } = useParams();
    const navigate = useNavigate();
    const cohortId = Number(id);
    const cohort = cohorts.find((c) => c.id === cohortId) ?? cohorts[0];
    const [subscribed, setSubscribed] = useState(cohort.isSubscribed ?? false);
    const members = pseudoMatch(cohort.id);
    const runs = cohortAgentRuns[cohort.id] ?? [];
    const isDynamic = cohort.type === 'dynamic';
    return (_jsxs("div", { style: {
            margin: -24, height: 'calc(100vh - 52px)',
            display: 'flex', flexDirection: 'column',
            background: '#ffffff',
        }, children: [_jsxs("div", { style: {
                    flexShrink: 0, padding: '10px 20px',
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16,
                    background: '#ffffff',
                    boxShadow: '0 1px 0 rgba(15,23,42,0.04)',
                }, children: [_jsxs(Space, { size: 12, children: [_jsx(Button, { type: "text", icon: _jsx(ArrowLeftOutlined, {}), onClick: () => navigate(-1) }), _jsx("div", { style: {
                                    width: 36, height: 36, borderRadius: 8, flexShrink: 0,
                                    background: isDynamic ? '#eff6ff' : '#f4f4f5',
                                    color: isDynamic ? '#2563eb' : '#71717a',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    fontSize: 17,
                                }, children: isDynamic ? _jsx(ApartmentOutlined, {}) : _jsx(SnippetsOutlined, {}) }), _jsxs("div", { style: { lineHeight: 1.3 }, children: [_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 8 }, children: [_jsx("h2", { style: { margin: 0, fontSize: 15, fontWeight: 600, color: '#09090b', letterSpacing: '-0.01em' }, children: cohort.name }), _jsx(StatusPill, { tone: isDynamic ? 'accent' : 'neutral', children: isDynamic ? '动态群组' : '静态快照' }), subscribed && _jsx(StatusPill, { tone: "info", dot: true, children: "\u5DF2\u8BA2\u9605" })] }), _jsxs("div", { style: { display: 'flex', gap: 10, fontSize: 11, color: '#71717a', marginTop: 2 }, children: [_jsxs("span", { style: { fontFamily: "'JetBrains Mono'" }, children: [cohort.memberCount, " \u4EBA"] }), _jsx("span", { style: { color: '#d4d4d8' }, children: "\u00B7" }), _jsxs("span", { children: [cohort.ownerName, " \u521B\u5EFA"] }), cohort.createdAt && (_jsxs(_Fragment, { children: [_jsx("span", { style: { color: '#d4d4d8' }, children: "\u00B7" }), _jsx("span", { style: { fontFamily: "'JetBrains Mono'" }, children: new Date(cohort.createdAt).toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' }) })] })), _jsx("span", { style: { color: '#d4d4d8' }, children: "\u00B7" }), _jsxs("span", { children: ["\u53EF\u89C1 ", cohort.visibility === 'private' ? '私有' : cohort.visibility === 'department' ? '科室' : '公开'] }), isDynamic && cohort.refreshInterval && cohort.refreshInterval !== 'manual' && (_jsxs(_Fragment, { children: [_jsx("span", { style: { color: '#d4d4d8' }, children: "\u00B7" }), _jsxs("span", { children: ["\u6BCF ", cohort.refreshInterval, " \u5237\u65B0"] })] }))] })] })] }), _jsxs(Space, { size: 6, children: [_jsx(Button, { size: "small", icon: subscribed ? _jsx(BellOutlined, {}) : _jsx(BellOutlined, {}), onClick: () => setSubscribed(!subscribed), children: subscribed ? '取消订阅' : '订阅' }), _jsx(Button, { size: "small", icon: _jsx(EditOutlined, {}), onClick: () => navigate(`/cohorts/${cohort.id}/edit`), children: "\u7F16\u8F91" }), _jsx(Button, { size: "small", type: "primary", icon: _jsx(PlayCircleOutlined, {}), onClick: () => message.info('启动智能体执行向导（mock）'), children: "\u5BF9\u6B64\u7FA4\u7EC4\u8FD0\u884C\u667A\u80FD\u4F53" })] })] }), _jsx("div", { style: { flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', background: '#f8fafc' }, children: _jsx(Tabs, { defaultActiveKey: "members", tabBarStyle: { margin: 0, padding: '0 20px', background: '#ffffff', borderBottom: '1px solid rgba(15,23,42,0.04)' }, items: [
                        { key: 'members', label: _jsxs("span", { children: ["\u6210\u5458\u5217\u8868 ", _jsx("span", { style: { fontFamily: "'JetBrains Mono'", color: '#a1a1aa', marginLeft: 4 }, children: cohort.memberCount })] }),
                            children: _jsx(MembersTab, { cohort: cohort, members: members, navigate: navigate }) },
                        { key: 'rule', label: _jsx("span", { children: "\u89C4\u5219\u5B9A\u4E49" }),
                            children: _jsx(RuleTab, { cohort: cohort, navigate: navigate }) },
                        { key: 'history', label: _jsxs("span", { children: ["\u6267\u884C\u5386\u53F2 ", _jsx("span", { style: { fontFamily: "'JetBrains Mono'", color: '#a1a1aa', marginLeft: 4 }, children: cohort.agentRunCount ?? runs.length })] }),
                            children: _jsx(HistoryTab, { cohort: cohort, runs: runs }) },
                        { key: 'sub', label: _jsxs("span", { children: ["\u8BA2\u9605 / \u8BBE\u7F6E ", _jsx("span", { style: { fontFamily: "'JetBrains Mono'", color: '#a1a1aa', marginLeft: 4 }, children: cohort.subscriberCount ?? 0 })] }),
                            children: _jsx(SubTab, { cohort: cohort, subscribed: subscribed, onToggleSub: () => setSubscribed(!subscribed), navigate: navigate }) },
                        { key: 'analytic', label: _jsx("span", { children: "\u7EDF\u8BA1\u5206\u6790" }),
                            children: _jsx(AnalyticsTab, { cohort: cohort }) },
                    ], style: { flex: 1, display: 'flex', flexDirection: 'column' } }) })] }));
}
/* ============ Tab 1: 成员列表 ============ */
function MembersTab({ cohort, members, navigate }) {
    return (_jsxs("div", { style: { padding: 16, overflowY: 'auto' }, children: [_jsxs("div", { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, flexWrap: 'wrap', gap: 12 }, children: [_jsxs(Space, { size: 8, children: [_jsxs(StatusPill, { tone: "danger", dot: true, children: [cohort.riskDistribution.high, " \u9AD8\u5371"] }), _jsxs(StatusPill, { tone: "warning", dot: true, children: [cohort.riskDistribution.medium, " \u4E2D\u5371"] }), _jsxs(StatusPill, { tone: "info", dot: true, children: [cohort.riskDistribution.low, " \u5173\u6CE8"] }), _jsxs(StatusPill, { tone: "success", dot: true, children: [cohort.riskDistribution.normal, " \u6B63\u5E38"] })] }), _jsxs(Space, { size: 6, children: [_jsxs("span", { style: { fontSize: 11, color: '#71717a' }, children: ["\u6700\u8FD1\u5237\u65B0 ", _jsx("strong", { style: { color: '#0f172a', fontFamily: "'JetBrains Mono'" }, children: fmtTime(cohort.lastRefreshedAt) })] }), _jsx(Button, { size: "small", icon: _jsx(ReloadOutlined, {}), onClick: () => message.success('已刷新群组成员'), children: "\u7ACB\u5373\u5237\u65B0" })] })] }), _jsx(Surface, { padding: 0, children: _jsx(Table, { dataSource: members, rowKey: "id", size: "middle", pagination: { pageSize: 20 }, onRow: (p) => ({ onClick: () => navigate(`/patients/${p.id}`), style: { cursor: 'pointer' } }), columns: [
                        { title: '床位', dataIndex: 'bedNo', width: 70, render: (v) => _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontWeight: 500 }, children: v }) },
                        {
                            title: '患者', width: 140,
                            render: (_, p) => (_jsxs(Space, { size: 6, children: [_jsx(Avatar, { size: 24, style: { background: p.gender === 'male' ? 'linear-gradient(135deg, #0f766e, #14b8a6)' : 'linear-gradient(135deg, #be185d, #ec4899)', fontSize: 10, fontWeight: 600 }, children: p.name.charAt(0) }), _jsxs("div", { children: [_jsx("div", { style: { fontWeight: 500, fontSize: 13 }, children: p.name }), _jsxs("div", { style: { fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa' }, children: [p.age, " \u00B7 ", p.gender === 'male' ? '男' : '女'] })] })] })),
                        },
                        { title: '住院号', dataIndex: 'mrn', width: 100, render: (v) => _jsx("code", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#475569' }, children: v }) },
                        { title: '科室', dataIndex: 'deptName', width: 130, ellipsis: true },
                        { title: '主治', dataIndex: 'attendingPhysician', width: 70, render: (v) => v ?? _jsx("span", { style: { color: '#cbd5e1' }, children: "\u2014" }) },
                        { title: '主要诊断', dataIndex: 'primaryDiagnosis', ellipsis: true },
                        { title: '风险', dataIndex: 'riskLevel', width: 80, render: (l) => _jsx(RiskBadge, { level: l }) },
                        { title: 'AI 预警', dataIndex: 'aiAlerts', width: 80, render: (n) => n > 0 ? _jsx(StatusPill, { tone: "warning", dot: true, children: n }) : _jsx("span", { style: { color: '#cbd5e1' }, children: "\u2014" }) },
                        {
                            title: '操作', width: 60, align: 'right',
                            render: (_, p) => (_jsx("a", { onClick: (e) => { e.stopPropagation(); navigate(`/patients/${p.id}`); }, style: { color: '#2563eb' }, children: "\u67E5\u770B" })),
                        },
                    ] }) })] }));
}
/* ============ Tab 2: 规则定义 ============ */
function RuleTab({ cohort, navigate }) {
    const [showJson, setShowJson] = useState(false);
    return (_jsxs("div", { style: { padding: 16, overflowY: 'auto' }, children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }, children: [_jsxs("span", { style: { fontSize: 12, color: '#71717a' }, children: ["\u7FA4\u7EC4\u89C4\u5219\uFF08", cohort.type === 'dynamic' ? '动态匹配' : '静态快照', "\uFF09"] }), _jsx(Button, { size: "small", icon: _jsx(EditOutlined, {}), onClick: () => navigate(`/cohorts/${cohort.id}/edit`), children: "\u7F16\u8F91\u89C4\u5219" })] }), _jsxs(Surface, { children: [_jsxs("div", { style: { marginBottom: 14 }, children: [_jsx("span", { style: { fontSize: 11, color: '#71717a', letterSpacing: '0.06em', textTransform: 'uppercase', marginRight: 8 }, children: "\u7EC4\u5408\u65B9\u5F0F" }), _jsx(StatusPill, { tone: "accent", children: cohort.rule?.combine === 'OR' ? '满足任意 (OR)' : '同时满足 (AND)' })] }), _jsx("div", { style: { display: 'flex', flexDirection: 'column', gap: 6 }, children: (cohort.rule?.conditions ?? []).map((c, i) => (_jsxs("div", { style: {
                                display: 'flex', alignItems: 'center', gap: 10,
                                padding: '10px 12px',
                                background: '#fafaf9', borderRadius: 6, fontSize: 13,
                            }, children: [_jsx("span", { style: {
                                        width: 22, height: 22, borderRadius: 4,
                                        background: '#ffffff', color: '#71717a', fontSize: 11,
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        fontFamily: "'JetBrains Mono'", flexShrink: 0,
                                        border: '1px solid rgba(15,23,42,0.06)',
                                    }, children: i + 1 }), _jsxs("span", { style: { fontWeight: 500, color: '#0f172a' }, children: [fieldLabel[c.field] ?? c.field, c.fieldDetail && _jsxs("span", { style: { color: '#71717a', marginLeft: 4 }, children: ["\u00B7 ", c.fieldDetail] })] }), _jsx("span", { style: { color: '#71717a' }, children: opLabel[c.op] }), _jsxs("span", { style: { fontWeight: 500, color: '#2563eb' }, children: [Array.isArray(c.value) ? c.value.join(' / ') : String(c.value), c.value2 != null && ` 至 ${c.value2}`, c.unit && _jsx("span", { style: { color: '#71717a', marginLeft: 4, fontWeight: 400 }, children: c.unit })] })] }, c.id))) })] }), _jsxs(Surface, { style: { marginTop: 12 }, children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }, children: [_jsx("span", { style: { fontSize: 11, color: '#71717a', letterSpacing: '0.06em', textTransform: 'uppercase' }, children: "JSON DSL" }), _jsxs(Button, { size: "small", type: "link", onClick: () => setShowJson(!showJson), children: [showJson ? '隐藏' : '展开', " ", _jsx(RightOutlined, { style: { fontSize: 10, transform: showJson ? 'rotate(90deg)' : 'none' } })] })] }), showJson && (_jsx("pre", { style: {
                            background: '#0f172a', color: '#e2e8f0',
                            padding: 14, borderRadius: 6,
                            fontSize: 11, lineHeight: 1.6,
                            margin: 0, overflowX: 'auto',
                            fontFamily: "'JetBrains Mono', monospace",
                        }, children: JSON.stringify(cohort.rule, null, 2) }))] })] }));
}
/* ============ Tab 3: 执行历史 ============ */
function HistoryTab({ cohort, runs }) {
    return (_jsxs("div", { style: { padding: 16, overflowY: 'auto' }, children: [_jsxs("div", { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }, children: [_jsxs(Space, { size: 8, children: [_jsxs(StatusPill, { tone: "accent", dot: true, children: ["\u7D2F\u8BA1\u6267\u884C ", cohort.agentRunCount?.toLocaleString() ?? 0, " \u6B21"] }), _jsxs(StatusPill, { tone: "warning", dot: true, children: ["\u7D2F\u8BA1\u9884\u8B66 ", cohort.alertCount ?? 0, " \u6761"] })] }), _jsx(Button, { size: "small", type: "primary", icon: _jsx(PlayCircleOutlined, {}), onClick: () => message.info('启动新的智能体执行（mock）'), children: "\u7ACB\u5373\u6267\u884C\u65B0\u667A\u80FD\u4F53" })] }), _jsx(Surface, { padding: 0, children: _jsx(Table, { dataSource: runs, rowKey: "id", size: "middle", pagination: { pageSize: 20 }, columns: [
                        { title: '时间', dataIndex: 'date', width: 130, render: (v) => _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }, children: fmtTime(v) }) },
                        { title: '智能体', dataIndex: 'agentName', render: (v, r) => (_jsxs("div", { children: [_jsx("div", { style: { fontWeight: 500 }, children: v }), _jsx("div", { style: { fontSize: 10, color: '#a1a1aa' }, children: r.agentCategory })] })) },
                        { title: '触发方式', dataIndex: 'triggeredBy', width: 140 },
                        { title: '成员', dataIndex: 'membersTotal', width: 70, render: (v) => _jsx("span", { style: { fontFamily: "'JetBrains Mono'" }, children: v }) },
                        { title: '成功', dataIndex: 'success', width: 70, render: (v) => _jsx("span", { style: { fontFamily: "'JetBrains Mono'", color: '#16a34a' }, children: v }) },
                        { title: '需关注', dataIndex: 'attention', width: 80, render: (v) => v > 0 ? _jsx("span", { style: { fontFamily: "'JetBrains Mono'", color: '#dc2626' }, children: v }) : _jsx("span", { style: { color: '#cbd5e1' }, children: "\u2014" }) },
                        { title: '操作', width: 80, align: 'right', render: () => _jsx("a", { style: { color: '#2563eb' }, children: "\u67E5\u770B\u62A5\u544A" }) },
                    ], locale: { emptyText: '暂无执行记录' } }) })] }));
}
/* ============ Tab 4: 订阅 / 设置 ============ */
function SubTab({ cohort, subscribed, onToggleSub, navigate }) {
    void navigate;
    return (_jsxs("div", { style: { padding: 16, overflowY: 'auto', maxWidth: 800 }, children: [_jsxs(Surface, { style: { marginBottom: 12 }, children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }, children: [_jsxs("div", { children: [_jsx("div", { style: { fontSize: 13, fontWeight: 600 }, children: "\u8BA2\u9605\u8005\u7BA1\u7406" }), _jsxs("div", { style: { fontSize: 11, color: '#71717a', marginTop: 2 }, children: ["\u5171 ", cohort.subscriberCount ?? 0, " \u4EBA\u8BA2\u9605 \u00B7 \u8BA2\u9605\u540E\u8BE5\u7FA4\u7EC4\u7684\u65B0 AI \u9884\u8B66\u4F1A\u8FDB\u5165\u4F60\u7684 inbox"] })] }), _jsx(Button, { type: subscribed ? 'default' : 'primary', icon: _jsx(BellOutlined, {}), onClick: onToggleSub, children: subscribed ? '取消订阅' : '我要订阅' })] }), _jsxs("div", { style: { display: 'flex', flexWrap: 'wrap', gap: 8 }, children: [(cohort.subscriberNames ?? []).map((n) => (_jsxs("div", { style: {
                                    display: 'inline-flex', alignItems: 'center', gap: 6,
                                    padding: '4px 10px 4px 4px',
                                    background: '#fafaf9', borderRadius: 16,
                                    fontSize: 12,
                                }, children: [_jsx(Avatar, { size: 20, style: { background: 'linear-gradient(135deg, #2563eb, #3b82f6)', fontSize: 10, fontWeight: 600 }, children: n.charAt(0) }), _jsx("span", { children: n })] }, n))), (!cohort.subscriberNames || cohort.subscriberNames.length === 0) && (_jsx("span", { style: { fontSize: 12, color: '#a1a1aa' }, children: "\u6682\u65E0\u8BA2\u9605\u8005" }))] })] }), _jsxs(Surface, { children: [_jsx("div", { style: { fontSize: 13, fontWeight: 600, marginBottom: 12 }, children: "\u8BBE\u7F6E" }), _jsx(SettingRow, { label: "\u53EF\u89C1\u6027", value: cohort.visibility === 'private' ? '私有（仅创建者）' :
                            cohort.visibility === 'department' ? '科室共享' : '全院公开' }), _jsx(SettingRow, { label: "\u5237\u65B0\u9891\u7387", value: cohort.type === 'static' ? '静态快照（不刷新）' :
                            cohort.refreshInterval === '1h' ? '每 1 小时' :
                                cohort.refreshInterval === '4h' ? '每 4 小时' :
                                    cohort.refreshInterval === '24h' ? '每 24 小时' : '手动刷新' }), _jsx(SettingRow, { label: "\u521B\u5EFA\u65F6\u95F4", value: cohort.createdAt ? new Date(cohort.createdAt).toLocaleString('zh-CN') : '—' }), _jsx(SettingRow, { label: "\u6700\u8FD1\u5237\u65B0", value: fmtTime(cohort.lastRefreshedAt) }), _jsx(SettingRow, { label: "\u521B\u5EFA\u8005", value: cohort.ownerName }), _jsx("div", { style: { marginTop: 18, padding: '12px 0', borderTop: '1px solid rgba(15,23,42,0.06)' }, children: _jsx(Popconfirm, { title: "\u5220\u9664\u7FA4\u7EC4", description: "\u5220\u9664\u540E\u8BE5\u7FA4\u7EC4\u89C4\u5219\u3001\u8BA2\u9605\u3001\u6267\u884C\u8BB0\u5F55\u90FD\u4F1A\u4E22\u5931\uFF0C\u786E\u8BA4\u5220\u9664\uFF1F", okText: "\u786E\u8BA4\u5220\u9664", okButtonProps: { danger: true }, cancelText: "\u53D6\u6D88", onConfirm: () => message.warning('已删除（mock）'), children: _jsx(Tooltip, { title: "\u4EC5\u521B\u5EFA\u8005\u53EF\u5220\u9664", children: _jsx(Button, { danger: true, icon: _jsx(DeleteOutlined, {}), children: "\u5220\u9664\u6B64\u7FA4\u7EC4" }) }) }) })] })] }));
}
function SettingRow({ label, value }) {
    return (_jsxs("div", { style: {
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '8px 0', borderBottom: '1px dashed rgba(15,23,42,0.04)',
            fontSize: 12,
        }, children: [_jsx("span", { style: { color: '#71717a' }, children: label }), _jsxs(Space, { size: 6, children: [_jsx("span", { style: { color: '#0f172a' }, children: value }), _jsx(Button, { type: "text", size: "small", icon: _jsx(EditOutlined, {}), style: { fontSize: 11 } })] })] }));
}
/* ============ Tab 5: 统计分析 ============ */
function AnalyticsTab({ cohort }) {
    // 假数据
    const memberTrend = [22, 24, 23, 26, 25, 28, 30, 32, 31, 33, 35, 36, 35, 37, 38, 38, 37, 39, 40, 38, 41, 40, 38, 37, 38, 38, 36, 37, 38, cohort.memberCount];
    const agentRuns = [
        { name: '医嘱审核 & 实时干预', count: 4286 },
        { name: '药学监护', count: 2104 },
        { name: 'TDM 解读', count: 1287 },
        { name: '药学查房', count: 528 },
        { name: 'ADR 监测', count: 216 },
    ];
    const maxRun = Math.max(...agentRuns.map((a) => a.count));
    return (_jsxs("div", { style: { padding: 16, overflowY: 'auto', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }, children: [_jsxs(Surface, { children: [_jsx("div", { style: { fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 6 }, children: "\u6210\u5458\u53D8\u5316 \u00B7 \u8FD1 30 \u5929" }), _jsxs("div", { style: { display: 'flex', alignItems: 'baseline', gap: 6, marginBottom: 10 }, children: [_jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 28, fontWeight: 600 }, children: cohort.memberCount }), _jsxs("span", { style: { fontSize: 11, color: '#16a34a' }, children: ["\u2191 +", cohort.memberCount - memberTrend[0], " \u8F83 30 \u5929\u524D"] })] }), _jsxs("svg", { viewBox: "0 0 300 80", width: "100%", height: 80, children: [_jsx("polyline", { fill: "none", stroke: "#2563eb", strokeWidth: "2", points: memberTrend.map((v, i) => `${(i / (memberTrend.length - 1)) * 300},${80 - (v / 45) * 70}`).join(' ') }), _jsx("polyline", { fill: "rgba(37,99,235,0.06)", stroke: "none", points: `0,80 ${memberTrend.map((v, i) => `${(i / (memberTrend.length - 1)) * 300},${80 - (v / 45) * 70}`).join(' ')} 300,80` })] })] }), _jsxs(Surface, { children: [_jsx("div", { style: { fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 6 }, children: "\u98CE\u9669\u5206\u5E03" }), _jsx("div", { style: { marginTop: 16 }, children: [
                            { label: '高危', value: cohort.riskDistribution.high, color: '#dc2626' },
                            { label: '中危', value: cohort.riskDistribution.medium, color: '#d97706' },
                            { label: '关注', value: cohort.riskDistribution.low, color: '#2563eb' },
                            { label: '正常', value: cohort.riskDistribution.normal, color: '#16a34a' },
                        ].map((r) => {
                            const pct = Math.round((r.value / cohort.memberCount) * 100);
                            return (_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8, fontSize: 12 }, children: [_jsx("span", { style: { width: 40, color: r.color, fontWeight: 500 }, children: r.label }), _jsx("div", { style: { flex: 1, height: 8, background: '#f4f4f5', borderRadius: 4, overflow: 'hidden' }, children: _jsx("div", { style: { width: `${pct}%`, height: '100%', background: r.color } }) }), _jsx("span", { style: { fontFamily: "'JetBrains Mono'", width: 36, textAlign: 'right' }, children: r.value }), _jsxs("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa', width: 36, textAlign: 'right' }, children: [pct, "%"] })] }, r.label));
                        }) })] }), _jsxs(Surface, { style: { gridColumn: 'span 2' }, children: [_jsx("div", { style: { fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 10 }, children: "\u667A\u80FD\u4F53\u6267\u884C\u9891\u6B21 Top 5" }), agentRuns.map((a) => {
                        const pct = Math.round((a.count / maxRun) * 100);
                        return (_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8, fontSize: 12 }, children: [_jsx("span", { style: { width: 200, color: '#0f172a' }, children: a.name }), _jsx("div", { style: { flex: 1, height: 8, background: '#f4f4f5', borderRadius: 4, overflow: 'hidden' }, children: _jsx("div", { style: { width: `${pct}%`, height: '100%', background: '#2563eb' } }) }), _jsx("span", { style: { fontFamily: "'JetBrains Mono'", width: 60, textAlign: 'right', color: '#3f3f46' }, children: a.count.toLocaleString() })] }, a.name));
                    })] }), _jsxs(Surface, { style: { gridColumn: 'span 2' }, children: [_jsx("div", { style: { fontSize: 11, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#71717a', marginBottom: 10 }, children: "\u9884\u8B66\u7C7B\u578B Top 5" }), _jsxs("table", { style: { width: '100%', fontSize: 12 }, children: [_jsx("thead", { children: _jsxs("tr", { style: { color: '#71717a', textAlign: 'left' }, children: [_jsx("th", { style: { padding: '6px 0', fontWeight: 500 }, children: "\u7C7B\u578B" }), _jsx("th", { style: { padding: '6px 0', fontWeight: 500, width: 80 }, children: "\u8FD1 30 \u5929" }), _jsx("th", { style: { padding: '6px 0', fontWeight: 500, width: 80 }, children: "\u8F83\u4E0A\u6708" })] }) }), _jsx("tbody", { children: [
                                    { type: '剂量超量', n: 32, delta: '+4' },
                                    { type: '药物相互作用', n: 21, delta: '-2' },
                                    { type: '过敏风险', n: 14, delta: '+1' },
                                    { type: '肝肾损伤监测', n: 12, delta: '+3' },
                                    { type: '重复用药', n: 9, delta: '-1' },
                                ].map((r, i) => (_jsxs("tr", { style: { borderTop: '1px solid rgba(15,23,42,0.04)' }, children: [_jsx("td", { style: { padding: '6px 0' }, children: r.type }), _jsx("td", { style: { padding: '6px 0', fontFamily: "'JetBrains Mono'" }, children: r.n }), _jsx("td", { style: { padding: '6px 0', fontFamily: "'JetBrains Mono'", color: r.delta.startsWith('+') ? '#dc2626' : '#16a34a' }, children: r.delta })] }, i))) })] })] })] }));
}

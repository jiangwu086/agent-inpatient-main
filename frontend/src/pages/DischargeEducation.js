import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Space, Button, Select, Avatar, Table } from 'antd';
import { SendOutlined, ExportOutlined, MobileOutlined, PrinterOutlined, MessageOutlined, ThunderboltOutlined, ArrowRightOutlined } from '@ant-design/icons';
import { useState } from 'react';
import { Surface, StatusPill, ViewToggle } from '@/components/ui';
import { useViewMode } from '@/hooks/useViewMode';
const allItems = [
    { id: 14001, patient: '钱某某', bed: '04-05', age: 65, dischargeDate: '2026-05-19', drugCount: 4, status: 'pending', languageLevel: 'intermediate', primaryDx: '冠心病 PCI 术后' },
    { id: 14002, patient: '周某某', bed: '05-11', age: 60, dischargeDate: '2026-05-19', drugCount: 6, status: 'generated', languageLevel: 'basic', primaryDx: '心力衰竭' },
    { id: 14003, patient: '吴某某', bed: '03-15', age: 70, dischargeDate: '2026-05-20', drugCount: 5, status: 'delivered', languageLevel: 'intermediate', primaryDx: '冠心病', channels: ['sms', 'print'] },
    { id: 14004, patient: '郑某某', bed: '04-18', age: 62, dischargeDate: '2026-05-20', drugCount: 3, status: 'pending', languageLevel: 'advanced', primaryDx: 'NSTEMI' },
    { id: 14005, patient: '孙某某', bed: '02-09', age: 78, dischargeDate: '2026-05-21', drugCount: 7, status: 'pending', languageLevel: 'basic', primaryDx: '不稳定心绞痛' },
    { id: 14006, patient: '李某某', bed: '03-08', age: 72, dischargeDate: '2026-05-19', drugCount: 5, status: 'delivered', languageLevel: 'intermediate', primaryDx: '房颤+高血压', channels: ['sms', 'wechat'] },
];
const statusConf = {
    pending: { tone: 'warning', label: '待生成' },
    generated: { tone: 'info', label: '已生成 · 待审' },
    delivered: { tone: 'success', label: '已推送' },
};
const langLabel = { basic: '基础（小学）', intermediate: '中等（中学）', advanced: '高级（大学）' };
const channelIcons = { sms: _jsx(MobileOutlined, {}), print: _jsx(PrinterOutlined, {}), wechat: _jsx(MessageOutlined, {}) };
const channelLabel = { sms: '短信', print: '纸质', wechat: '微信' };
function EduCard({ i }) {
    const sc = statusConf[i.status];
    return (_jsxs(Surface, { hoverable: true, padding: 14, children: [_jsxs("div", { style: { display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 10 }, children: [_jsx(Avatar, { size: 36, style: { background: 'linear-gradient(135deg, #2563eb, #3b82f6)', fontSize: 14, fontWeight: 600 }, children: i.patient.charAt(0) }), _jsxs("div", { style: { flex: 1, minWidth: 0 }, children: [_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }, children: [_jsx("h3", { style: { margin: 0, fontSize: 14, fontWeight: 600, color: '#09090b' }, children: i.patient }), _jsxs("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }, children: [i.age, " \u00B7 \u5E8A ", i.bed] })] }), _jsx("div", { style: { fontSize: 12, color: '#3f3f46' }, children: i.primaryDx })] }), _jsx(StatusPill, { tone: sc.tone, dot: true, children: sc.label })] }), _jsxs("div", { style: {
                    padding: '10px 12px', background: '#fafaf9', borderRadius: 6,
                    display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginBottom: 12,
                }, children: [_jsxs("div", { children: [_jsx("div", { style: { fontSize: 10, color: '#a1a1aa', letterSpacing: '0.08em', textTransform: 'uppercase', fontWeight: 600 }, children: "\u51FA\u9662" }), _jsx("div", { style: { fontFamily: "'JetBrains Mono'", fontSize: 12, fontWeight: 500, color: '#09090b', marginTop: 3 }, children: i.dischargeDate })] }), _jsxs("div", { children: [_jsx("div", { style: { fontSize: 10, color: '#a1a1aa', letterSpacing: '0.08em', textTransform: 'uppercase', fontWeight: 600 }, children: "\u5E26\u836F" }), _jsxs("div", { style: { fontFamily: "'JetBrains Mono'", fontSize: 12, fontWeight: 500, color: '#09090b', marginTop: 3 }, children: [i.drugCount, " \u79CD"] })] }), _jsxs("div", { children: [_jsx("div", { style: { fontSize: 10, color: '#a1a1aa', letterSpacing: '0.08em', textTransform: 'uppercase', fontWeight: 600 }, children: "\u8BED\u8A00\u7EA7" }), _jsx("div", { style: { fontSize: 11, color: '#09090b', fontWeight: 500, marginTop: 3 }, children: langLabel[i.languageLevel].split('（')[0] })] })] }), i.channels && (_jsx(Space, { size: 4, style: { marginBottom: 10 }, children: i.channels.map((c) => (_jsx(StatusPill, { tone: "success", children: _jsxs(Space, { size: 3, children: [channelIcons[c], channelLabel[c]] }) }, c))) })), _jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTop: '1px solid rgba(9,9,11,0.04)' }, children: [_jsxs("code", { style: { fontFamily: "'JetBrains Mono'", fontSize: 10, color: '#a1a1aa' }, children: ["EDU-", i.id] }), _jsxs(Space, { size: 4, children: [i.status === 'pending' && _jsx(Button, { size: "small", type: "primary", icon: _jsx(ThunderboltOutlined, {}), children: "AI \u751F\u6210" }), i.status === 'generated' && _jsx(Button, { size: "small", type: "primary", icon: _jsx(SendOutlined, {}), children: "\u63A8\u9001" }), _jsx(Button, { size: "small", icon: _jsx(ArrowRightOutlined, {}), children: "\u67E5\u770B" })] })] })] }));
}
export default function DischargeEducation() {
    const [view, setView] = useViewMode('discharge', 'cards');
    const [status, setStatus] = useState([]);
    const stCount = (s) => allItems.filter((i) => i.status === s).length;
    const items = status.length > 0 ? allItems.filter((i) => status.includes(i.status)) : allItems;
    return (_jsxs("div", { children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 12, flexWrap: 'wrap' }, children: [_jsxs(Space, { wrap: true, size: 6, children: [_jsx(Select, { mode: "multiple", allowClear: true, placeholder: "\u72B6\u6001", value: status, onChange: setStatus, style: { minWidth: 200 }, maxTagCount: "responsive", options: [
                                    { value: 'pending', label: `待生成 (${stCount('pending')})` },
                                    { value: 'generated', label: `待审核 (${stCount('generated')})` },
                                    { value: 'delivered', label: `已推送 (${stCount('delivered')})` },
                                ] }), _jsx(Select, { defaultValue: "week", style: { minWidth: 130 }, options: [{ value: 'today', label: '今日出院' }, { value: 'tomorrow', label: '明日出院' }, { value: 'week', label: '本周' }] })] }), _jsxs(Space, { size: 8, children: [_jsx(ViewToggle, { value: view, onChange: setView }), _jsx(Button, { icon: _jsx(ExportOutlined, {}), children: "\u5BFC\u51FA" }), _jsx(Button, { type: "primary", icon: _jsx(SendOutlined, {}), children: "\u6279\u91CF\u63A8\u9001" })] })] }), _jsxs("div", { style: { marginBottom: 10, fontSize: 12, color: '#71717a' }, children: ["\u672C\u5468 ", _jsx("strong", { style: { color: '#09090b', fontFamily: "'JetBrains Mono'" }, children: allItems.length }), " \u5F85\u51FA\u9662", _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), _jsxs("span", { style: { color: '#d97706' }, children: [stCount('pending'), " \u5F85\u751F\u6210"] }), _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), _jsxs("span", { style: { color: '#2563eb' }, children: [stCount('generated'), " \u5F85\u5BA1"] }), _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), _jsxs("span", { style: { color: '#16a34a' }, children: [stCount('delivered'), " \u5DF2\u63A8\u9001"] }), _jsx("span", { style: { color: '#d4d4d8', margin: '0 6px' }, children: "\u00B7" }), "\u663E\u793A ", _jsx("strong", { style: { color: '#09090b', fontFamily: "'JetBrains Mono'" }, children: items.length })] }), view === 'cards' && (_jsx("div", { style: { display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }, children: items.map((i) => _jsx(EduCard, { i: i }, i.id)) })), view === 'list' && (_jsx(Surface, { padding: 0, children: _jsx(Table, { dataSource: items, rowKey: "id", size: "middle", pagination: { pageSize: 20 }, columns: [
                        { title: '患者', width: 180, render: (_, i) => (_jsxs(Space, { children: [_jsx(Avatar, { size: 26, style: { background: 'linear-gradient(135deg, #2563eb, #3b82f6)', fontSize: 11, fontWeight: 600 }, children: i.patient.charAt(0) }), _jsxs("div", { children: [_jsx("div", { style: { fontWeight: 500 }, children: i.patient }), _jsxs("div", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }, children: [i.bed, " \u00B7 ", i.age, "\u5C81"] })] })] })) },
                        { title: '主诊', dataIndex: 'primaryDx' },
                        { title: '出院日', dataIndex: 'dischargeDate', width: 110, render: (v) => _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 12 }, children: v }) },
                        { title: '带药', dataIndex: 'drugCount', width: 70, render: (v) => _jsx(StatusPill, { tone: "info", children: _jsx("span", { style: { fontFamily: "'JetBrains Mono'" }, children: v }) }) },
                        { title: '语言级', dataIndex: 'languageLevel', width: 110, render: (v) => _jsx(StatusPill, { tone: "neutral", children: langLabel[v].split('（')[0] }) },
                        { title: '状态', dataIndex: 'status', width: 130, render: (s) => _jsx(StatusPill, { tone: statusConf[s].tone, dot: true, children: statusConf[s].label }) },
                        { title: '操作', width: 60, align: 'right', render: () => (_jsx("a", { style: { color: '#2563eb' }, children: "\u67E5\u770B" })) },
                    ] }) }))] }));
}

import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Card, Row, Col, Tag, Space, Button, Typography, Statistic, Progress } from 'antd';
import { PlusOutlined, EditOutlined, HistoryOutlined, EllipsisOutlined } from '@ant-design/icons';
import { agents } from '@/mock';
import { PageContainer } from '@/components/PageContainer';
const { Text } = Typography;
function statusTag(s, canaryPct) {
    const cfg = {
        active: { color: 'success', label: '✓ 已启用' },
        canary: { color: 'processing', label: `灰度 ${canaryPct}%` },
        testing: { color: 'warning', label: '⚠ 测试中' },
        draft: { color: 'default', label: '○ 草稿' },
        paused: { color: 'default', label: '⏸ 暂停' },
        archived: { color: 'default', label: '已归档' },
    };
    return _jsx(Tag, { color: cfg[s].color, children: cfg[s].label });
}
export default function AgentList() {
    return (_jsxs(PageContainer, { title: "\u667A\u80FD\u4F53", extra: _jsx(Button, { type: "primary", icon: _jsx(PlusOutlined, {}), children: "\u65B0\u5EFA\u667A\u80FD\u4F53" }), children: [_jsx(Card, { style: { marginBottom: 16 }, children: _jsxs(Space, { children: [_jsx("span", { children: "\u5206\u7C7B:" }), _jsxs(Tag, { color: "blue", children: ["\u5168\u90E8 (", agents.length, ")"] }), _jsxs(Tag, { children: ["\u5BA1\u65B9 (", agents.filter((a) => a.category === '审方').length, ")"] }), _jsxs(Tag, { children: ["\u76D1\u62A4 (", agents.filter((a) => a.category === '监护').length, ")"] }), _jsxs(Tag, { children: ["\u6559\u80B2 (", agents.filter((a) => a.category === '教育').length, ")"] })] }) }), _jsxs(Row, { gutter: [16, 16], children: [agents.map((a) => (_jsx(Col, { span: 8, children: _jsxs(Card, { hoverable: true, title: _jsxs(Space, { children: [_jsx("strong", { children: a.name }), _jsxs(Text, { type: "secondary", style: { fontSize: 12 }, children: ["v", a.currentVersion] })] }), extra: statusTag(a.status, a.canaryPct), actions: [
                                _jsxs(Space, { children: [_jsx(EditOutlined, {}), " \u7F16\u8F91"] }),
                                _jsxs(Space, { children: [_jsx(HistoryOutlined, {}), " \u5386\u53F2"] }),
                                _jsx(EllipsisOutlined, {}),
                            ], children: [_jsxs("div", { style: { marginBottom: 8, fontSize: 12, color: '#666' }, children: [_jsx(Tag, { children: a.category }), _jsx(Tag, { children: a.triggerTypes[0] === 'event' ? '事件触发' : a.triggerTypes[0] === 'cohort' ? '群组' : '手动' })] }), _jsxs("div", { style: { fontSize: 12, color: '#999', marginBottom: 12 }, children: ["\u6A21\u578B: ", a.model, _jsx("br", {}), "\u5DE5\u5177: ", a.toolCount, " \u4E2A Skill"] }), _jsxs(Row, { gutter: 8, children: [_jsx(Col, { span: 8, children: _jsx(Statistic, { title: "7\u5929\u8C03\u7528", value: a.invocations7d, valueStyle: { fontSize: 16 } }) }), _jsx(Col, { span: 8, children: _jsx(Statistic, { title: "\u91C7\u7EB3\u7387", value: a.acceptanceRate ? a.acceptanceRate * 100 : 0, suffix: "%", precision: 0, valueStyle: { fontSize: 16, color: a.acceptanceRate ? '#52c41a' : '#999' } }) }), _jsx(Col, { span: 8, children: _jsx(Statistic, { title: "\u5E73\u5747\u8017\u65F6", value: a.avgDurationMs ? (a.avgDurationMs / 1000).toFixed(1) : 0, suffix: "s", valueStyle: { fontSize: 16 } }) })] }), a.status === 'canary' && (_jsx(Progress, { percent: a.canaryPct, size: "small", style: { marginTop: 12 }, format: (p) => `灰度 ${p}%` }))] }) }, a.id))), _jsx(Col, { span: 8, children: _jsx(Card, { hoverable: true, style: { minHeight: 280, display: 'flex', alignItems: 'center', justifyContent: 'center' }, children: _jsxs("div", { style: { textAlign: 'center', color: '#999' }, children: [_jsx(PlusOutlined, { style: { fontSize: 32, marginBottom: 8 } }), _jsx("div", { children: "+ \u521B\u5EFA\u667A\u80FD\u4F53" })] }) }) })] })] }));
}

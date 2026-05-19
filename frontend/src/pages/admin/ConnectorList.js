import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Card, Row, Col, Tag, Space, Button, Typography, Statistic, Badge, Tooltip } from 'antd';
import { PlusOutlined, SettingOutlined, ApiOutlined, FileSearchOutlined, PauseOutlined, ReloadOutlined, DatabaseOutlined, GlobalOutlined, FileOutlined, } from '@ant-design/icons';
import { connectors } from '@/mock';
import { PageContainer } from '@/components/PageContainer';
const { Text } = Typography;
const statusConfig = {
    active: { color: 'success', label: '🟢 运行中', badge: 'success' },
    paused: { color: 'warning', label: '🟡 暂停', badge: 'warning' },
    error: { color: 'error', label: '🔴 错误', badge: 'error' },
};
const sourceTypeIcons = {
    db_pull: _jsx(DatabaseOutlined, {}),
    hl7_mllp: _jsx(ApiOutlined, {}),
    fhir_subscription: _jsx(ApiOutlined, {}),
    webhook: _jsx(GlobalOutlined, {}),
    file_watch: _jsx(FileOutlined, {}),
};
const sourceTypeLabels = {
    db_pull: 'PostgreSQL DB Pull',
    hl7_mllp: 'HL7 v2 MLLP 监听',
    fhir_subscription: 'FHIR Subscription',
    webhook: 'REST Webhook',
    file_watch: 'File Watch',
};
export default function ConnectorList() {
    return (_jsxs(PageContainer, { title: "\u6570\u636E\u63A5\u5165 \u00B7 Connector", subtitle: "\u63A5\u5165\u9662\u5185 HIS / LIS / PACS / \u836F\u5E93 \u7B49\u6570\u636E\u6E90", extra: _jsx(Button, { type: "primary", icon: _jsx(PlusOutlined, {}), children: "\u65B0\u5EFA Connector" }), children: [_jsxs(Row, { gutter: 16, style: { marginBottom: 16 }, children: [_jsx(Col, { span: 6, children: _jsx(Card, { children: _jsx(Statistic, { title: "\u603B\u6570\u636E\u6E90", value: connectors.length }) }) }), _jsx(Col, { span: 6, children: _jsx(Card, { children: _jsx(Statistic, { title: "\u8FD0\u884C\u4E2D", value: connectors.filter((c) => c.status === 'active').length, valueStyle: { color: '#52c41a' } }) }) }), _jsx(Col, { span: 6, children: _jsx(Card, { children: _jsx(Statistic, { title: "\u5F02\u5E38", value: connectors.filter((c) => c.status === 'error').length, valueStyle: { color: '#f5222d' } }) }) }), _jsx(Col, { span: 6, children: _jsx(Card, { children: _jsx(Statistic, { title: "\u4ECA\u65E5\u4E8B\u4EF6\u603B\u91CF", value: connectors.reduce((s, c) => s + c.todayEvents, 0), suffix: "\u6761" }) }) })] }), _jsx(Space, { direction: "vertical", style: { width: '100%' }, size: 12, children: connectors.map((c) => (_jsxs(Card, { hoverable: true, children: [_jsxs(Row, { gutter: 16, align: "middle", children: [_jsx(Col, { span: 1, children: _jsx(Badge, { status: statusConfig[c.status].badge }) }), _jsx(Col, { span: 6, children: _jsxs(Space, { children: [sourceTypeIcons[c.sourceType], _jsxs("div", { children: [_jsx("strong", { style: { fontSize: 15 }, children: c.name }), _jsx("div", { style: { fontSize: 12, color: '#999' }, children: sourceTypeLabels[c.sourceType] })] })] }) }), _jsx(Col, { span: 5, children: _jsx(Text, { type: "secondary", style: { fontSize: 12, fontFamily: 'monospace' }, children: c.endpoint }) }), _jsxs(Col, { span: 4, children: [_jsx("div", { style: { fontSize: 12 }, children: "\u6700\u540E\u540C\u6B65:" }), _jsx("strong", { style: { fontSize: 13 }, children: c.status === 'error' ? (_jsx(Text, { type: "danger", children: new Date(c.lastSyncAt).toLocaleString('zh-CN') })) : (new Date(c.lastSyncAt).toLocaleString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })) })] }), _jsx(Col, { span: 4, children: _jsxs(Space, { children: [_jsx(Tooltip, { title: `今日 ${c.todayEvents} 条`, children: _jsxs(Tag, { color: "blue", children: [c.todayEvents.toLocaleString(), " \u6761/\u4ECA\u65E5"] }) }), _jsx(Tooltip, { title: "\u6210\u529F\u7387", children: _jsxs(Tag, { color: c.successRate > 0.95 ? 'success' : c.successRate > 0 ? 'warning' : 'error', children: [(c.successRate * 100).toFixed(1), "%"] }) })] }) }), _jsx(Col, { span: 4, children: _jsxs(Space, { children: [_jsx(Button, { size: "small", icon: _jsx(SettingOutlined, {}), children: "\u914D\u7F6E" }), _jsx(Button, { size: "small", icon: _jsx(FileSearchOutlined, {}), children: "Mapping" }), _jsx(Button, { size: "small", icon: c.status === 'active' ? _jsx(PauseOutlined, {}) : _jsx(ReloadOutlined, {}), children: c.status === 'active' ? '暂停' : '重启' })] }) })] }), c.errorMessage && (_jsxs("div", { style: { marginTop: 10, padding: 8, background: '#fff1f0', borderLeft: '3px solid #f5222d', fontSize: 12 }, children: ["\u26A0\uFE0F ", c.errorMessage] }))] }, c.id))) })] }));
}

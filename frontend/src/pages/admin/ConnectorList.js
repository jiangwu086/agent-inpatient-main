import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Space, Button, Tooltip, Table } from 'antd';
import { PlusOutlined, SettingOutlined, FileSearchOutlined, PauseOutlined, ReloadOutlined, DatabaseOutlined, GlobalOutlined, ApiOutlined, FileOutlined, WarningOutlined, } from '@ant-design/icons';
import { connectors } from '@/mock';
import { StatusPill, Surface, PageTitle, Metric, ViewToggle } from '@/components/ui';
import { useViewMode } from '@/hooks/useViewMode';
const statusConf = {
    active: { tone: 'success', label: '运行中' },
    paused: { tone: 'warning', label: '已暂停' },
    error: { tone: 'danger', label: '错误' },
};
const sourceTypeIcons = {
    db_pull: { icon: _jsx(DatabaseOutlined, {}), label: 'PostgreSQL DB Pull' },
    hl7_mllp: { icon: _jsx(ApiOutlined, {}), label: 'HL7 v2 MLLP 监听' },
    fhir_subscription: { icon: _jsx(ApiOutlined, {}), label: 'FHIR Subscription' },
    webhook: { icon: _jsx(GlobalOutlined, {}), label: 'REST Webhook' },
    file_watch: { icon: _jsx(FileOutlined, {}), label: 'File Watch' },
};
export default function ConnectorList() {
    const [view, setView] = useViewMode('connectors', 'cards');
    return (_jsxs("div", { children: [_jsx(PageTitle, { eyebrow: "\u6570\u636E\u63A5\u5165", title: "Connector", description: "\u7BA1\u7406\u9662\u5185 HIS / LIS / PACS / \u836F\u5E93 \u7B49\u6570\u636E\u6E90\u63A5\u5165\u5668\uFF0C\u76D1\u63A7\u540C\u6B65\u72B6\u6001\u4E0E\u9519\u8BEF", action: _jsxs(Space, { children: [_jsx(ViewToggle, { value: view, onChange: setView }), _jsx(Button, { type: "primary", icon: _jsx(PlusOutlined, {}), children: "\u65B0\u5EFA Connector" })] }) }), _jsxs("div", { style: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }, children: [_jsx(Surface, { children: _jsx(Metric, { label: "\u603B\u6570\u636E\u6E90", value: connectors.length }) }), _jsx(Surface, { children: _jsx(Metric, { label: "\u8FD0\u884C\u4E2D", value: connectors.filter((c) => c.status === 'active').length, accent: "success" }) }), _jsx(Surface, { children: _jsx(Metric, { label: "\u5F02\u5E38", value: connectors.filter((c) => c.status === 'error').length, accent: "danger" }) }), _jsx(Surface, { children: _jsx(Metric, { label: "\u4ECA\u65E5\u4E8B\u4EF6\u91CF", value: connectors.reduce((s, c) => s + c.todayEvents, 0).toLocaleString(), accent: "info", sublabel: "\u6761" }) })] }), view === 'list' && (_jsx(Surface, { padding: 0, children: _jsx(Table, { dataSource: connectors, rowKey: "id", size: "middle", pagination: false, columns: [
                        { title: '名称', render: (_, c) => _jsxs(Space, { children: [sourceTypeIcons[c.sourceType].icon, _jsx("strong", { children: c.name })] }) },
                        { title: '类型', dataIndex: 'sourceType', width: 180, render: (v) => _jsx(StatusPill, { tone: "accent", children: sourceTypeIcons[v].label }) },
                        { title: 'Endpoint', dataIndex: 'endpoint', render: (v) => _jsx("code", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: '#71717a' }, children: v }) },
                        { title: '最后同步', dataIndex: 'lastSyncAt', width: 160, render: (v, c) => _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontSize: 11, color: c.status === 'error' ? '#dc2626' : '#71717a' }, children: new Date(v).toLocaleString('zh-CN') }) },
                        { title: '今日事件', dataIndex: 'todayEvents', width: 100, render: (v) => _jsx("span", { style: { fontFamily: "'JetBrains Mono'", fontWeight: 500 }, children: v.toLocaleString() }) },
                        { title: '成功率', dataIndex: 'successRate', width: 90, render: (v) => _jsxs("span", { style: { fontFamily: "'JetBrains Mono'", color: v > 0.95 ? '#16a34a' : v > 0 ? '#d97706' : '#dc2626' }, children: [(v * 100).toFixed(1), "%"] }) },
                        { title: '状态', dataIndex: 'status', width: 100, render: (s) => _jsx(StatusPill, { tone: statusConf[s].tone, dot: true, children: statusConf[s].label }) },
                        { title: '', width: 140, align: 'right', render: (_, c) => (_jsxs(Space, { size: 2, children: [_jsx(Button, { type: "text", size: "small", icon: _jsx(SettingOutlined, {}), title: "\u914D\u7F6E" }), _jsx(Button, { type: "text", size: "small", icon: _jsx(FileSearchOutlined, {}), title: "Mapping" }), _jsx(Button, { type: "text", size: "small", icon: c.status === 'active' ? _jsx(PauseOutlined, {}) : _jsx(ReloadOutlined, {}) })] })) },
                    ] }) })), view === 'cards' && _jsx("div", { style: { display: 'grid', gap: 12 }, children: connectors.map((c) => (_jsx(Surface, { hoverable: true, children: _jsxs("div", { style: { display: 'grid', gridTemplateColumns: '1fr auto', gap: 16, alignItems: 'flex-start' }, children: [_jsxs("div", { children: [_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }, children: [_jsx("div", { style: {
                                                    width: 36, height: 36, borderRadius: 6,
                                                    background: '#eff6ff', color: '#2563eb',
                                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                    fontSize: 18,
                                                }, children: sourceTypeIcons[c.sourceType].icon }), _jsxs("div", { children: [_jsx("h3", { style: { margin: 0, fontSize: 15, fontWeight: 600, color: '#0f172a' }, children: c.name }), _jsx("div", { style: { fontSize: 11, color: '#94a3b8', marginTop: 2 }, children: sourceTypeIcons[c.sourceType].label })] }), _jsx(StatusPill, { tone: statusConf[c.status].tone, dot: true, children: statusConf[c.status].label })] }), _jsx("div", { style: {
                                            fontFamily: "'JetBrains Mono'", fontSize: 12, color: '#475569',
                                            background: '#fafaf9', padding: '6px 10px', borderRadius: 4, display: 'inline-block',
                                            border: '1px solid #f1f5f9',
                                        }, children: c.endpoint }), _jsxs("div", { style: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 24, marginTop: 14 }, children: [_jsxs("div", { children: [_jsx("div", { style: { fontSize: 10, color: '#94a3b8', letterSpacing: '0.08em', textTransform: 'uppercase' }, children: "\u6700\u540E\u540C\u6B65" }), _jsx("div", { style: { fontFamily: "'JetBrains Mono'", fontSize: 13, fontWeight: 500, color: c.status === 'error' ? '#b91c1c' : '#0f172a', marginTop: 4 }, children: new Date(c.lastSyncAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }) })] }), _jsxs("div", { children: [_jsx("div", { style: { fontSize: 10, color: '#94a3b8', letterSpacing: '0.08em', textTransform: 'uppercase' }, children: "\u4ECA\u65E5\u4E8B\u4EF6" }), _jsx("div", { style: { fontFamily: "'JetBrains Mono'", fontSize: 17, fontWeight: 600, color: '#0f172a', marginTop: 2 }, children: c.todayEvents.toLocaleString() })] }), _jsxs("div", { children: [_jsx("div", { style: { fontSize: 10, color: '#94a3b8', letterSpacing: '0.08em', textTransform: 'uppercase' }, children: "\u6210\u529F\u7387" }), _jsxs("div", { style: {
                                                            fontFamily: "'JetBrains Mono'", fontSize: 17, fontWeight: 600, marginTop: 2,
                                                            color: c.successRate > 0.95 ? '#15803d' : c.successRate > 0 ? '#b45309' : '#b91c1c',
                                                        }, children: [(c.successRate * 100).toFixed(1), "%"] })] })] }), c.errorMessage && (_jsxs("div", { style: {
                                            marginTop: 14, padding: '10px 12px', background: '#fef2f2',
                                            borderLeft: '3px solid #b91c1c', borderRadius: '0 4px 4px 0',
                                            fontSize: 12, color: '#7f1d1d', display: 'flex', gap: 8, alignItems: 'center',
                                        }, children: [_jsx(WarningOutlined, { style: { fontSize: 13, color: '#b91c1c' } }), _jsx("span", { children: c.errorMessage })] }))] }), _jsxs(Space, { direction: "vertical", align: "end", children: [_jsxs(Space, { children: [_jsx(Button, { size: "small", icon: _jsx(SettingOutlined, {}), children: "\u914D\u7F6E" }), _jsx(Button, { size: "small", icon: _jsx(FileSearchOutlined, {}), children: "Mapping" })] }), _jsxs(Space, { children: [_jsx(Tooltip, { title: "\u67E5\u770B\u540C\u6B65\u65E5\u5FD7", children: _jsx(Button, { size: "small", type: "text", children: "\u65E5\u5FD7" }) }), _jsx(Button, { size: "small", icon: c.status === 'active' ? _jsx(PauseOutlined, {}) : _jsx(ReloadOutlined, {}), children: c.status === 'active' ? '暂停' : c.status === 'error' ? '重连' : '启动' })] })] })] }) }, c.id))) })] }));
}

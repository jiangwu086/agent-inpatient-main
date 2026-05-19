import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Layout } from 'antd';
import { Outlet } from 'react-router-dom';
import { useState } from 'react';
import { AppHeader } from './Header';
import { Sidebar } from './Sidebar';
import { useUiStore } from '@/stores/ui';
const { Sider, Content } = Layout;
export function AppLayout() {
    const [collapsed, setCollapsed] = useState(false);
    const chromeHidden = useUiStore((s) => s.chromeHidden);
    return (_jsxs(Layout, { style: { minHeight: '100vh' }, children: [_jsx("div", { style: {
                    position: 'sticky', top: 0, zIndex: 100,
                    height: chromeHidden ? 0 : 52, overflow: 'hidden',
                    transition: 'height 220ms cubic-bezier(0.2, 0.8, 0.2, 1)',
                }, children: _jsx(AppHeader, {}) }), _jsxs("div", { style: {
                    position: 'fixed', top: 0, left: 0, zIndex: 200,
                    width: collapsed ? 80 : 232, height: 52,
                    background: '#09090b',
                    display: 'flex', alignItems: 'center', padding: '0 20px', gap: 10,
                    transition: 'width 220ms',
                }, children: [_jsx("div", { style: {
                            width: 26, height: 26, borderRadius: 5,
                            background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontFamily: "'JetBrains Mono', monospace", flexShrink: 0,
                            fontSize: 12, fontWeight: 700, color: '#ffffff', letterSpacing: '-0.04em',
                            boxShadow: '0 0 0 0.5px rgba(255,255,255,0.08), inset 0 1px 0 rgba(255,255,255,0.18)',
                        }, children: "cw" }), !collapsed && (_jsxs("div", { style: { display: 'flex', flexDirection: 'column', lineHeight: 1.2 }, children: [_jsx("span", { style: { fontSize: 13, fontWeight: 600, color: '#fafafa', letterSpacing: '-0.01em' }, children: "\u9662\u5185 AI \u7CFB\u7EDF" }), _jsx("span", { style: { fontSize: 10, color: '#71717a', letterSpacing: '0.06em', textTransform: 'uppercase', fontWeight: 500 }, children: "chocwell \u00B7 v0.1" })] }))] }), _jsxs(Layout, { children: [_jsx(Sider, { collapsible: true, collapsed: collapsed, onCollapse: setCollapsed, width: 232, theme: "dark", className: "app-sider", style: {
                            height: 'calc(100vh - 52px)',
                            position: 'sticky',
                            top: 52,
                            left: 0,
                        }, children: _jsx(Sidebar, { collapsed: collapsed }) }), _jsx(Layout, { style: { padding: 24, background: '#fafaf9' }, children: _jsx(Content, { style: { minHeight: 'calc(100vh - 52px - 48px)' }, children: _jsx(Outlet, {}) }) })] })] }));
}

import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Layout } from 'antd';
import { Outlet } from 'react-router-dom';
import { useState } from 'react';
import { AppHeader } from './Header';
import { Sidebar } from './Sidebar';
const { Sider, Content } = Layout;
export function AppLayout() {
    const [collapsed, setCollapsed] = useState(false);
    return (_jsxs(Layout, { style: { minHeight: '100vh' }, children: [_jsx(AppHeader, {}), _jsxs(Layout, { children: [_jsx(Sider, { collapsible: true, collapsed: collapsed, onCollapse: setCollapsed, width: 224, theme: "dark", style: { overflow: 'auto', height: 'calc(100vh - 56px)', position: 'sticky', top: 56, left: 0 }, children: _jsx(Sidebar, { collapsed: collapsed }) }), _jsx(Layout, { style: { padding: 20, background: '#f5f7fa' }, children: _jsx(Content, { style: { minHeight: 'calc(100vh - 56px - 40px)' }, children: _jsx(Outlet, {}) }) })] })] }));
}

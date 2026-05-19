import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Menu } from 'antd';
import { useNavigate, useLocation } from 'react-router-dom';
import { Badge } from 'antd';
import { menuConfig } from '@/router/menu';
function toAntdItems(items) {
    return items.map((item) => {
        const label = item.badge != null
            ? (_jsxs("span", { style: { display: 'inline-flex', justifyContent: 'space-between', width: '100%' }, children: [_jsx("span", { children: item.label }), _jsx(Badge, { count: item.badge, size: "small" })] }))
            : item.label;
        return {
            key: item.path ?? item.key,
            icon: item.icon,
            label,
            children: item.children ? toAntdItems(item.children) : undefined,
        };
    });
}
export function Sidebar({ collapsed }) {
    const navigate = useNavigate();
    const location = useLocation();
    const items = toAntdItems(menuConfig);
    return (_jsx(Menu, { mode: "inline", theme: "dark", inlineCollapsed: collapsed, selectedKeys: [location.pathname], defaultOpenKeys: ['workbench', 'agent', 'admin'], style: { height: '100%', borderRight: 0, paddingTop: 8 }, items: items, onClick: ({ key }) => {
            if (typeof key === 'string' && key.startsWith('/')) {
                navigate(key);
            }
        } }));
}

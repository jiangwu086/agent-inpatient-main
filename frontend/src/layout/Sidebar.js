import { jsx as _jsx } from "react/jsx-runtime";
import { Menu } from 'antd';
import { useNavigate, useLocation } from 'react-router-dom';
import { menuConfig } from '@/router/menu';
function toAntdItems(items) {
    return items.map((item) => ({
        key: item.path ?? item.key,
        icon: item.icon,
        label: item.label,
        children: item.children ? toAntdItems(item.children) : undefined,
    }));
}
export function Sidebar({ collapsed }) {
    const navigate = useNavigate();
    const location = useLocation();
    const items = toAntdItems(menuConfig);
    return (_jsx(Menu, { mode: "inline", theme: "dark", inlineCollapsed: collapsed, selectedKeys: [location.pathname], defaultOpenKeys: ['workbench', 'agent', 'admin'], style: { height: '100%', borderRight: 0, paddingTop: 8 }, items: items, onClick: ({ key }) => {
            if (typeof key === 'string' && key.startsWith('/'))
                navigate(key);
        } }));
}

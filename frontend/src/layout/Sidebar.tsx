import { Menu } from 'antd';
import { useNavigate, useLocation } from 'react-router-dom';
import type { MenuProps } from 'antd';
import { menuConfig, type MenuConfig } from '@/router/menu';

type MenuItem = Required<MenuProps>['items'][number];

function toAntdItems(items: MenuConfig[]): MenuItem[] {
  return items.map((item) => ({
    key: item.path ?? item.key,
    icon: item.icon,
    label: item.label,
    children: item.children ? toAntdItems(item.children) : undefined,
  } as MenuItem));
}

export function Sidebar({ collapsed }: { collapsed?: boolean }) {
  const navigate = useNavigate();
  const location = useLocation();
  const items = toAntdItems(menuConfig);

  return (
    <Menu
      mode="inline"
      theme="dark"
      inlineCollapsed={collapsed}
      selectedKeys={[location.pathname]}
      defaultOpenKeys={['workbench', 'agent', 'admin', 'his-integration']}
      style={{ height: '100%', borderRight: 0, paddingTop: 8 }}
      items={items}
      onClick={({ key }) => {
        if (typeof key === 'string' && key.startsWith('/')) navigate(key);
      }}
    />
  );
}

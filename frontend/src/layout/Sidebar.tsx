import { Menu } from 'antd';
import { useNavigate, useLocation } from 'react-router-dom';
import type { MenuProps } from 'antd';
import { Badge } from 'antd';
import { menuConfig, type MenuConfig } from '@/router/menu';

type MenuItem = Required<MenuProps>['items'][number];

function toAntdItems(items: MenuConfig[]): MenuItem[] {
  return items.map((item) => {
    const label = item.badge != null
      ? (
          <span style={{ display: 'inline-flex', justifyContent: 'space-between', width: '100%' }}>
            <span>{item.label}</span>
            <Badge count={item.badge} size="small" />
          </span>
        )
      : item.label;
    return {
      key: item.path ?? item.key,
      icon: item.icon,
      label,
      children: item.children ? toAntdItems(item.children) : undefined,
    } as MenuItem;
  });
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
      defaultOpenKeys={['workbench', 'agent', 'admin']}
      style={{ height: '100%', borderRight: 0, paddingTop: 8 }}
      items={items}
      onClick={({ key }) => {
        if (typeof key === 'string' && key.startsWith('/')) {
          navigate(key);
        }
      }}
    />
  );
}

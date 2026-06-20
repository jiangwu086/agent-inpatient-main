import { Menu } from 'antd';
import { useNavigate, useLocation } from 'react-router-dom';
import { useState, useEffect } from 'react';
import type { MenuProps } from 'antd';
import { menuConfig, type MenuConfig } from '@/router/menu';

type MenuItem = Required<MenuProps>['items'][number];

const DEFAULT_OPEN = ['workbench', 'agent', 'admin', 'his-integration'];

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

  // 收起时强制 openKeys=[]，避免 AntD 把 defaultOpenKeys 当成"已激活的弹出菜单"
  // 在 inlineCollapsed 模式下自动弹出 popup 子菜单（覆盖首页内容）。
  const [openKeys, setOpenKeys] = useState<string[]>(collapsed ? [] : DEFAULT_OPEN);
  useEffect(() => {
    setOpenKeys(collapsed ? [] : DEFAULT_OPEN);
  }, [collapsed]);

  return (
    <Menu
      mode="inline"
      theme="dark"
      inlineCollapsed={collapsed}
      selectedKeys={[location.pathname]}
      openKeys={openKeys}
      onOpenChange={(keys) => setOpenKeys(keys as string[])}
      style={{ height: '100%', borderRight: 0, paddingTop: 8 }}
      items={items}
      onClick={({ key }) => {
        if (typeof key === 'string' && key.startsWith('/')) navigate(key);
      }}
    />
  );
}

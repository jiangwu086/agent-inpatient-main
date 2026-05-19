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

  return (
    <Layout style={{ minHeight: '100vh' }}>
      {/* sticky header - 滚动时收起（真实收起空间）*/}
      <div style={{
        position: 'sticky', top: 0, zIndex: 100,
        height: chromeHidden ? 0 : 52, overflow: 'hidden',
        transition: 'height 220ms cubic-bezier(0.2, 0.8, 0.2, 1)',
      }}>
        <AppHeader />
      </div>
      <Layout>
        <Sider
          collapsible
          collapsed={collapsed}
          onCollapse={setCollapsed}
          width={232}
          theme="dark"
          className="app-sider"
          style={{
            height: chromeHidden ? '100vh' : 'calc(100vh - 52px)',
            position: 'sticky',
            top: chromeHidden ? 0 : 52,
            left: 0,
            transition: 'height 220ms, top 220ms',
          }}
        >
          <Sidebar collapsed={collapsed} />
        </Sider>
        <Layout style={{ padding: 24, background: '#fafaf9' }}>
          <Content style={{ minHeight: 'calc(100vh - 52px - 48px)' }}>
            <Outlet />
          </Content>
        </Layout>
      </Layout>
    </Layout>
  );
}

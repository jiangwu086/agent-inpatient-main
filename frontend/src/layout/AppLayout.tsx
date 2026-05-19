import { Layout } from 'antd';
import { Outlet } from 'react-router-dom';
import { useState } from 'react';
import { AppHeader } from './Header';
import { Sidebar } from './Sidebar';

const { Sider, Content } = Layout;

export function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <Layout style={{ minHeight: '100vh' }}>
      {/* sticky header */}
      <div style={{ position: 'sticky', top: 0, zIndex: 100 }}>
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
          style={{ height: 'calc(100vh - 52px)', position: 'sticky', top: 52, left: 0 }}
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

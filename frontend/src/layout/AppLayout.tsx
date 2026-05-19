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
      <AppHeader />
      <Layout>
        <Sider
          collapsible
          collapsed={collapsed}
          onCollapse={setCollapsed}
          width={224}
          theme="dark"
          style={{ overflow: 'auto', height: 'calc(100vh - 56px)', position: 'sticky', top: 56, left: 0 }}
        >
          <Sidebar collapsed={collapsed} />
        </Sider>
        <Layout style={{ padding: 20, background: '#f5f7fa' }}>
          <Content style={{ minHeight: 'calc(100vh - 56px - 40px)' }}>
            <Outlet />
          </Content>
        </Layout>
      </Layout>
    </Layout>
  );
}

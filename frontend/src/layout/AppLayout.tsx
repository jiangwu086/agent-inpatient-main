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
      {/* sticky header - 滚动时收起 */}
      <div style={{
        position: 'sticky', top: 0, zIndex: 100,
        height: chromeHidden ? 0 : 52, overflow: 'hidden',
        transition: 'height 220ms cubic-bezier(0.2, 0.8, 0.2, 1)',
      }}>
        <AppHeader />
      </div>
      {/* 浮动 Logo —— 永远显示在最左上 */}
      <div style={{
        position: 'fixed', top: 0, left: 0, zIndex: 200,
        width: collapsed ? 80 : 232, height: 52,
        background: '#09090b',
        display: 'flex', alignItems: 'center', padding: '0 20px', gap: 10,
        transition: 'width 220ms',
      }}>
        <div style={{
          width: 26, height: 26, borderRadius: 5,
          background: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontFamily: "'JetBrains Mono', monospace", flexShrink: 0,
          fontSize: 12, fontWeight: 700, color: '#ffffff', letterSpacing: '-0.04em',
          boxShadow: '0 0 0 0.5px rgba(255,255,255,0.08), inset 0 1px 0 rgba(255,255,255,0.18)',
        }}>cw</div>
        {!collapsed && (
          <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.2 }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: '#fafafa', letterSpacing: '-0.01em' }}>
              院内 AI 系统
            </span>
            <span style={{ fontSize: 10, color: '#71717a', letterSpacing: '0.06em', textTransform: 'uppercase', fontWeight: 500 }}>
              chocwell · v0.1
            </span>
          </div>
        )}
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

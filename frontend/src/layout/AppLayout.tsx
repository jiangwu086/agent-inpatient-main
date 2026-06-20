import { Layout } from 'antd';
import { Outlet } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { AppHeader } from './Header';
import { Sidebar } from './Sidebar';
import { useUiStore } from '@/stores/ui';
import { useAuthStore } from '@/stores/auth';
import { authApi } from '@/api/auth';
import { subscribe } from '@/api/broadcast';

const { Sider, Content } = Layout;

const SIDER_COLLAPSED_KEY = 'app:sider:collapsed';

function readPersistedCollapsed(): boolean {
  try {
    const v = localStorage.getItem(SIDER_COLLAPSED_KEY);
    return v === '1';
  } catch {
    return false;
  }
}

function initialCollapsed(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia('(max-width: 1024px)').matches) return true;
  return readPersistedCollapsed();
}

export function AppLayout() {
  const [collapsed, setCollapsedState] = useState<boolean>(initialCollapsed);
  const chromeHidden = useUiStore((s) => s.chromeHidden);
  const token = useAuthStore((s) => s.token);
  const setUser = useAuthStore((s) => s.setUser);

  // 启动时若已有 token 但 user 缺失，调 /auth/me 同步用户与权限
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    authApi.me().then((u) => { if (!cancelled) setUser(u); }).catch(() => { /* 401 由拦截器处理 */ });
    return () => { cancelled = true; };
  }, [token, setUser]);

  // 跨 tab 同步：监听 auth:logout
  useEffect(() => {
    return subscribe((msg) => {
      if (msg.type === 'auth:logout') {
        useAuthStore.getState().logout({ silent: true });
        if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
          window.location.href = '/login';
        }
      }
    });
  }, []);

  const setCollapsed = (v: boolean) => {
    setCollapsedState(v);
    // 仅在宽屏下持久化用户偏好，窄屏的"被迫折叠"不写入
    if (typeof window !== 'undefined' && !window.matchMedia('(max-width: 1024px)').matches) {
      try { localStorage.setItem(SIDER_COLLAPSED_KEY, v ? '1' : '0'); } catch { /* noop */ }
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 1024px)');
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        setCollapsedState(true);
      } else {
        setCollapsedState(readPersistedCollapsed());
      }
    };
    // 兼容老浏览器
    if (mq.addEventListener) mq.addEventListener('change', onChange);
    else mq.addListener(onChange);
    return () => {
      if (mq.removeEventListener) mq.removeEventListener('change', onChange);
      else mq.removeListener(onChange);
    };
  }, []);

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
            height: 'calc(100vh - 52px)',
            position: 'fixed',
            top: 52,
            left: 0,
            zIndex: 90,
            background: '#09090b',
          }}
        >
          <Sidebar collapsed={collapsed} />
        </Sider>
        <Layout style={{
          padding: 24, background: '#fafaf9',
          marginLeft: collapsed ? 80 : 232,
          transition: 'margin-left 220ms cubic-bezier(0.2, 0.8, 0.2, 1)',
        }}>
          <Content style={{ minHeight: 'calc(100vh - 52px - 48px)' }}>
            <Outlet />
          </Content>
        </Layout>
      </Layout>
    </Layout>
  );
}

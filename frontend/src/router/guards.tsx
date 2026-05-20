import { useEffect, useState, type ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Spin, Result, Button } from 'antd';
import { useAuthStore } from '@/stores/auth';
import { authApi } from '@/api/auth';
import { subscribe } from '@/api/broadcast';

/**
 * 路由守卫：保证已登录。
 * 启动时若 localStorage 有 token 但 store.user 缺失，会调 /auth/me 校验并填充 user。
 */
export function RequireAuth({ children }: { children?: ReactNode }) {
  const location = useLocation();
  const token = useAuthStore((s) => s.token);
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const ready = useAuthStore((s) => s.ready);
  const setReady = useAuthStore((s) => s.setReady);
  const logout = useAuthStore((s) => s.logout);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (!token) {
      setReady(true);
      return;
    }
    if (user && ready) return;
    setChecking(true);
    authApi
      .me()
      .then((u) => setUser(u))
      .catch(() => logout({ silent: true }))
      .finally(() => {
        setReady(true);
        setChecking(false);
      });
  }, [token, user, ready, setUser, setReady, logout]);

  // 跨 tab 同步
  useEffect(() => {
    return subscribe((msg) => {
      if (msg.type === 'auth:logout') {
        useAuthStore.getState().logout({ silent: true });
      }
    });
  }, []);

  if (!token) {
    const ret = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?return=${ret}`} replace />;
  }
  if (checking || !ready) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Spin tip="加载中…" />
      </div>
    );
  }
  return children ? <>{children}</> : <Outlet />;
}

export function RequirePermission({ code, children }: { code: string; children: ReactNode }) {
  const has = useAuthStore((s) => s.hasPermission(code));
  if (!has) {
    return (
      <Result
        status="403"
        title="403"
        subTitle="抱歉，您没有访问此页面的权限。"
        extra={<Button type="primary" onClick={() => window.history.back()}>返回</Button>}
      />
    );
  }
  return <>{children}</>;
}

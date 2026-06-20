import { Navigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/auth';

/**
 * 旧 /profile 路由 → 跳到 /admin/users/{currentUserId}
 * 用户详情页（UserDetail）作为唯一的"人"详情页，
 * 看自己时显示自助按钮（启用 MFA、改密），看别人时显示管理员按钮（停用、重置密码）。
 */
export default function ProfileRedirect() {
  const user = useAuthStore((s) => s.user);
  if (!user?.id) return <Navigate to="/login" replace />;
  return <Navigate to={`/admin/users/${user.id}`} replace />;
}

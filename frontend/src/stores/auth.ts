import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { broadcast } from '@/api/broadcast';
import type { CurrentUser } from '@/api/types';

interface AuthState {
  token: string | null;
  user: CurrentUser | null;
  permissions: string[];
  ready: boolean;
  setReady: (ready: boolean) => void;
  setUser: (user: CurrentUser | null) => void;
  isAuthenticated: () => boolean;
  hasPermission: (code: string) => boolean;
  login: (token: string, user: CurrentUser, opts?: { silent?: boolean }) => void;
  logout: (opts?: { silent?: boolean }) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      user: null,
      permissions: [],
      ready: false,
      setReady: (ready) => set({ ready }),
      setUser: (user) =>
        set({
          user,
          permissions: user?.permissions ?? [],
        }),
      isAuthenticated: () => !!get().token,
      hasPermission: (code) => {
        if (!code) return true;
        const perms = get().permissions;
        if (!perms || perms.length === 0) return false;
        if (perms.includes('*') || perms.includes('*:*')) return true;
        return perms.includes(code);
      },
      login: (token, user, opts) => {
        set({
          token,
          user,
          permissions: user.permissions ?? [],
          ready: true,
        });
        if (!opts?.silent) {
          broadcast({ type: 'auth:login', payload: { token, userId: user.id } });
        }
      },
      logout: (opts) => {
        set({
          token: null,
          user: null,
          permissions: [],
          ready: true,
        });
        if (!opts?.silent) {
          broadcast({ type: 'auth:logout' });
        }
      },
    }),
    {
      name: 'inpatient-auth',
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        token: s.token,
        user: s.user,
        permissions: s.permissions,
      }),
    },
  ),
);

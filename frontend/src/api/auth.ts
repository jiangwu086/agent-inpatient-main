import { api, useMock } from './client';
import type { CurrentUser, LoginResponseDto, UnreadCountDto } from './types';
import { currentUser as mockUser } from '@/mock/current-user';
import { messages as mockMessages } from '@/mock/messages';

/**
 * 认证 / 当前用户相关接口。
 *
 * 真接口：business-app /api/v1/iam/auth/*
 * Mock 兜底：使用 @/mock/current-user
 */
export const authApi = {
  async login(username: string, password: string): Promise<LoginResponseDto> {
    if (useMock) {
      const userMock = adaptMockUser();
      return {
        accessToken: 'mock-token-' + Date.now(),
        tokenType: 'Bearer',
        expiresIn: 7200,
        sessionId: 'mock-session',
        user: userMock,
      };
    }
    return await api.post<LoginResponseDto>('/api/v1/iam/auth/login', { username, password });
  },

  async me(): Promise<CurrentUser> {
    if (useMock) return adaptMockUser();
    return await api.get<CurrentUser>('/api/v1/iam/auth/me');
  },

  async logout(): Promise<void> {
    if (useMock) return;
    try {
      await api.post<void>('/api/v1/iam/auth/logout');
    } catch {
      /* 忽略登出错误，本地清理仍然执行 */
    }
  },
};

export const messageApi = {
  async unreadCount(): Promise<UnreadCountDto> {
    if (useMock) {
      const byCategory: Record<string, number> = {};
      let total = 0;
      for (const m of mockMessages) {
        if (m.status === 'unread') {
          byCategory[m.category] = (byCategory[m.category] ?? 0) + 1;
          total += 1;
        }
      }
      return { total, byCategory };
    }
    try {
      return await api.get<UnreadCountDto>('/api/v1/message/inbox/unread-count');
    } catch {
      // 真接口出错时也回退到 mock，保证 Header 不崩
      const byCategory: Record<string, number> = {};
      let total = 0;
      for (const m of mockMessages) {
        if (m.status === 'unread') {
          byCategory[m.category] = (byCategory[m.category] ?? 0) + 1;
          total += 1;
        }
      }
      return { total, byCategory };
    }
  },
};

function adaptMockUser(): CurrentUser {
  return {
    id: mockUser.id,
    username: mockUser.username,
    displayName: mockUser.displayName,
    primaryDeptName: mockUser.primaryDeptName,
    roleIds: mockUser.roles,
    roleNames: mockUser.roles,
    permissions: mockUser.permissions,
  };
}

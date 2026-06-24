import { api, useMock } from './client';
import type { CurrentUser, LoginResponseDto, UnreadCountDto } from './types';
import { currentUser as mockUser } from '@/mock/current-user';

/**
 * 认证 / 当前用户相关接口。
 *
 * 真接口：business-app /api/v1/iam/auth/*
 * Mock 兜底：使用 @/mock/current-user
 */
export const authApi = {
  async login(username: string, password: string,
              captchaId?: string, captcha?: string): Promise<LoginResponseDto> {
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
    return await api.post<LoginResponseDto>('/api/v1/iam/auth/login',
      { username, password, captchaId, captcha });
  },

  /** 拉一张新的图形验证码（4 位字符，5 分钟有效）。 */
  async getCaptcha(): Promise<{ captchaId: string; svg: string }> {
    if (useMock) return { captchaId: 'mock', svg: '<svg/>' };
    return await api.get<{ captchaId: string; svg: string }>('/api/v1/iam/auth/captcha');
  },

  /** MFA 第二步：用 6 位 TOTP 码 + mfaSessionToken 换 accessToken。 */
  async loginMfa(mfaSessionToken: string, code: string): Promise<LoginResponseDto> {
    return await api.post<LoginResponseDto>('/api/v1/iam/auth/login/mfa', { mfaSessionToken, code });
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
      return { total: 0, byCategory: {} };
    }
    return await api.get<UnreadCountDto>('/api/v1/message/inbox/unread-count');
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

import { call } from './client';
import type { LoginSession, Preferences, ProfileToken, UserProfile } from '@/types';
import { currentUserProfile as mockProfile } from '@/mock/profile';

/**
 * L10 个人 API
 * 真接口：business-app /api/v1/iam/profile*
 * Mock 兜底：@/mock/profile
 */

export interface ChangePasswordPayload {
  oldPassword: string;
  newPassword: string;
}

export interface CreateTokenPayload {
  name: string;
  scope: string[];
  expiresAt?: string;
}

export const profileApi = {
  get() {
    return call<UserProfile>(
      '/api/v1/iam/profile',
      { method: 'GET' },
      () => mockProfile,
    );
  },

  update(payload: Partial<UserProfile>) {
    return call<UserProfile>(
      '/api/v1/iam/profile',
      { method: 'PUT', data: payload },
      () => ({ ...mockProfile, ...payload } as UserProfile),
    );
  },

  changePassword(payload: ChangePasswordPayload) {
    return call<void>(
      '/api/v1/iam/profile/change-password',
      { method: 'POST', data: payload },
      () => undefined as unknown as void,
    );
  },

  // ── 个人 API tokens ──────────────────────────
  listTokens() {
    return call<ProfileToken[]>(
      '/api/v1/iam/profile/tokens',
      { method: 'GET' },
      () => mockProfile.tokens,
    );
  },

  createToken(payload: CreateTokenPayload) {
    return call<ProfileToken>(
      '/api/v1/iam/profile/tokens',
      { method: 'POST', data: payload },
      () => ({
        id: `tok-${Date.now()}`,
        name: payload.name,
        token: `sk-cw_mock_${Date.now().toString(36)}************************${Math.random().toString(16).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
        scope: payload.scope,
        expiresAt: payload.expiresAt,
      } as ProfileToken),
    );
  },

  revokeToken(tokenId: string) {
    return call<void>(
      `/api/v1/iam/profile/tokens/${tokenId}`,
      { method: 'DELETE' },
      () => undefined as unknown as void,
    );
  },

  // ── 登录会话 ─────────────────────────────────
  listSessions() {
    return call<LoginSession[]>(
      '/api/v1/iam/profile/sessions',
      { method: 'GET' },
      () => mockProfile.sessions,
    );
  },

  revokeSession(sessionId: string) {
    return call<void>(
      `/api/v1/iam/profile/sessions/${sessionId}`,
      { method: 'DELETE' },
      () => undefined as unknown as void,
    );
  },

  revokeAllOtherSessions() {
    return call<{ revoked: number }>(
      '/api/v1/iam/profile/sessions/_revoke-others',
      { method: 'POST' },
      () => ({ revoked: Math.max(0, mockProfile.sessions.filter((s) => !s.isCurrent).length) }),
    );
  },

  // ── 三方绑定 ─────────────────────────────────
  listBindings() {
    return call<UserProfile['bindings']>(
      '/api/v1/iam/profile/bindings',
      { method: 'GET' },
      () => mockProfile.bindings,
    );
  },

  bind(provider: 'dingtalk' | 'wecom', code: string) {
    return call<UserProfile['bindings'][number]>(
      `/api/v1/iam/profile/bindings/${provider}`,
      { method: 'POST', data: { code } },
      () => ({ provider, bound: true, account: 'mock-account', boundAt: new Date().toISOString() }),
    );
  },

  unbind(provider: 'dingtalk' | 'wecom') {
    return call<void>(
      `/api/v1/iam/profile/bindings/${provider}`,
      { method: 'DELETE' },
      () => undefined as unknown as void,
    );
  },

  // ── 偏好设置 ─────────────────────────────────
  getPreferences() {
    return call<Preferences>(
      '/api/v1/iam/profile/preferences',
      { method: 'GET' },
      () => {
        const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('mock:preferences') : null;
        if (raw) {
          try {
            return JSON.parse(raw) as Preferences;
          } catch {
            /* fallthrough */
          }
        }
        // 留给页面自己提供 defaults；这里返回一个不完整的占位，由调用方合并默认值
        return {} as Preferences;
      },
    );
  },

  updatePreferences(payload: Partial<Preferences>) {
    return call<Preferences>(
      '/api/v1/iam/profile/preferences',
      { method: 'PUT', data: payload },
      () => {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem('mock:preferences', JSON.stringify(payload));
        }
        return payload as Preferences;
      },
    );
  },

  // ── MFA (TOTP) ───────────────────────────────
  /** 启用前生成 secret + 二维码 URI（明文 secret 只这一次返回）。 */
  mfaSetup(): Promise<{ secret: string; otpauthUri: string }> {
    return call<{ secret: string; otpauthUri: string }>(
      '/api/v1/iam/profile/mfa/_setup',
      { method: 'POST' },
    );
  },
  /** 用 6 位 TOTP 码确认绑定 → 启用 MFA。返回 recovery codes。 */
  mfaConfirm(code: string): Promise<{ mfaEnabled: boolean; recoveryCodes: string[] }> {
    return call<{ mfaEnabled: boolean; recoveryCodes: string[] }>(
      '/api/v1/iam/profile/mfa/_confirm',
      { method: 'POST', data: { code } },
    );
  },
  /** 关闭 MFA（清空 secret） */
  mfaDisable(): Promise<void> {
    return call<void>(
      '/api/v1/iam/profile/mfa/_disable',
      { method: 'POST' },
    );
  },
};

/**
 * 与后端 cn.chocwell.inpatient.common.api.Result / PageResult 对齐
 * 详见 docs/data-model.md §1.5
 */

export interface Result<T = unknown> {
  code: number;
  message: string;
  data: T;
  traceId?: string;
  serverTime?: string;
}

export interface PageResult<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
  totalPages: number;
}

export interface PageQuery {
  page?: number;
  size?: number;
  sort?: string;
}

export interface LoginResponseDto {
  accessToken?: string;
  tokenType?: string;
  expiresIn?: number;
  sessionId?: string;
  user?: CurrentUserDto;
  // MFA 第一步：密码通过 + 需要第二因子时只返回这两个字段
  mfaRequired?: boolean;
  mfaSessionToken?: string;
}

export interface CurrentUserDto {
  id: number;
  username: string;
  displayName: string;
  staffNo?: string;
  title?: string;
  avatarUrl?: string;
  avatarColor?: string;
  status?: string;
  primaryDeptId?: number;
  primaryDeptName?: string;
  extraDeptIds?: number[];
  extraDeptNames?: string[];
  roleIds?: string[];
  roleNames?: string[];
  permissions?: string[];
  mfaEnabled?: boolean;
  mustChangePassword?: boolean;
}

export type CurrentUser = CurrentUserDto;

export interface UnreadCountDto {
  total: number;
  byCategory?: Record<string, number>;
}

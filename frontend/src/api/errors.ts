/**
 * 业务错误码 → 中文消息映射。
 * 与后端 cn.chocwell.inpatient.common.api.ErrorCode 一致。
 */

export const ErrorCode = {
  OK: 0,
  VALIDATION: 10001,
  UNAUTHORIZED: 10002,
  FORBIDDEN: 10003,
  NOT_FOUND: 10004,
  METHOD_NOT_ALLOWED: 10005,
  CONFLICT: 10006,
  RATE_LIMIT: 10007,
  IDEMPOTENT_REPLAY: 10008,
  BUSINESS: 10100,
  SYSTEM: 10500,

  IAM_USER_NOT_FOUND: 20001,
  IAM_USER_EXISTS: 20002,
  IAM_BAD_CREDENTIALS: 20003,
  IAM_USER_DISABLED: 20004,
  IAM_USER_LOCKED: 20005,
  IAM_PASSWORD_POLICY: 20006,
  IAM_ROLE_NOT_FOUND: 20011,
  IAM_ROLE_EXISTS: 20012,
  IAM_ROLE_SYSTEM: 20013,
  IAM_DEPT_NOT_FOUND: 20021,
  IAM_DEPT_EXISTS: 20022,
  IAM_DEPT_HAS_CHILDREN: 20023,
  IAM_SESSION_NOT_FOUND: 20031,
  IAM_TOKEN_NOT_FOUND: 20041,
  IAM_SSO_INVALID: 20051,
} as const;

const messages: Record<number, string> = {
  [ErrorCode.VALIDATION]: '参数校验失败',
  [ErrorCode.UNAUTHORIZED]: '未登录或登录已失效',
  [ErrorCode.FORBIDDEN]: '无权访问',
  [ErrorCode.NOT_FOUND]: '资源不存在',
  [ErrorCode.METHOD_NOT_ALLOWED]: '请求方法不支持',
  [ErrorCode.CONFLICT]: '资源冲突',
  [ErrorCode.RATE_LIMIT]: '请求过于频繁，请稍后重试',
  [ErrorCode.IDEMPOTENT_REPLAY]: '幂等回放',
  [ErrorCode.BUSINESS]: '业务异常',
  [ErrorCode.SYSTEM]: '系统错误',

  [ErrorCode.IAM_USER_NOT_FOUND]: '用户不存在',
  [ErrorCode.IAM_USER_EXISTS]: '用户名已存在',
  [ErrorCode.IAM_BAD_CREDENTIALS]: '用户名或密码错误',
  [ErrorCode.IAM_USER_DISABLED]: '用户已停用，请联系管理员',
  [ErrorCode.IAM_USER_LOCKED]: '用户已锁定，请联系管理员',
  [ErrorCode.IAM_PASSWORD_POLICY]: '密码不符合策略',
  [ErrorCode.IAM_ROLE_NOT_FOUND]: '角色不存在',
  [ErrorCode.IAM_ROLE_EXISTS]: '角色编码已存在',
  [ErrorCode.IAM_ROLE_SYSTEM]: '系统角色不允许修改/删除',
  [ErrorCode.IAM_DEPT_NOT_FOUND]: '科室不存在',
  [ErrorCode.IAM_DEPT_EXISTS]: '科室编码已存在',
  [ErrorCode.IAM_DEPT_HAS_CHILDREN]: '科室存在下级，无法删除',
  [ErrorCode.IAM_SESSION_NOT_FOUND]: '会话不存在',
  [ErrorCode.IAM_TOKEN_NOT_FOUND]: 'Token 不存在',
  [ErrorCode.IAM_SSO_INVALID]: 'SSO 票据无效',
};

export function describeErrorCode(code: number, fallback?: string): string {
  return messages[code] ?? fallback ?? '操作失败';
}

export class ApiError extends Error {
  code: number;
  traceId?: string;

  constructor(payload: { code: number; message?: string; traceId?: string }) {
    super(payload.message || describeErrorCode(payload.code));
    this.code = payload.code;
    this.traceId = payload.traceId;
    this.name = 'ApiError';
  }
}

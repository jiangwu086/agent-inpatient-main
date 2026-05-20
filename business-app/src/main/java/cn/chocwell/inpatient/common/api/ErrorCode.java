package cn.chocwell.inpatient.common.api;

/**
 * 业务错误码 + HTTP status 映射。
 * 错误码段位详见 docs/data-model.md §1.5。
 */
public enum ErrorCode {
    OK(0, 200, "ok"),

    // 通用 10000-19999
    VALIDATION(10001, 400, "参数校验失败"),
    UNAUTHORIZED(10002, 401, "未登录或登录已失效"),
    FORBIDDEN(10003, 403, "无权访问"),
    NOT_FOUND(10004, 404, "资源不存在"),
    METHOD_NOT_ALLOWED(10005, 405, "请求方法不支持"),
    CONFLICT(10006, 409, "资源冲突"),
    RATE_LIMIT(10007, 429, "请求过于频繁"),
    IDEMPOTENT_REPLAY(10008, 200, "幂等回放"),
    BUSINESS(10100, 200, "业务异常"),
    SYSTEM(10500, 500, "系统错误"),

    // IAM 20000-29999
    IAM_USER_NOT_FOUND(20001, 404, "用户不存在"),
    IAM_USER_EXISTS(20002, 409, "用户名已存在"),
    IAM_BAD_CREDENTIALS(20003, 401, "用户名或密码错误"),
    IAM_USER_DISABLED(20004, 403, "用户已停用"),
    IAM_USER_LOCKED(20005, 403, "用户已锁定"),
    IAM_PASSWORD_POLICY(20006, 400, "密码不符合策略"),
    IAM_ROLE_NOT_FOUND(20011, 404, "角色不存在"),
    IAM_ROLE_EXISTS(20012, 409, "角色编码已存在"),
    IAM_ROLE_SYSTEM(20013, 403, "系统角色不允许修改/删除"),
    IAM_DEPT_NOT_FOUND(20021, 404, "科室不存在"),
    IAM_DEPT_EXISTS(20022, 409, "科室编码已存在"),
    IAM_DEPT_HAS_CHILDREN(20023, 409, "科室存在下级，无法删除"),
    IAM_SESSION_NOT_FOUND(20031, 404, "会话不存在"),
    IAM_TOKEN_NOT_FOUND(20041, 404, "Token 不存在"),
    IAM_SSO_INVALID(20051, 401, "SSO 票据无效"),
    ;

    private final int code;
    private final int httpStatus;
    private final String defaultMessage;

    ErrorCode(int code, int httpStatus, String defaultMessage) {
        this.code = code;
        this.httpStatus = httpStatus;
        this.defaultMessage = defaultMessage;
    }

    public int getCode() {
        return code;
    }

    public int getHttpStatus() {
        return httpStatus;
    }

    public String getDefaultMessage() {
        return defaultMessage;
    }
}

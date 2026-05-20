package cn.chocwell.inpatient.common.web;

/**
 * 通过 ThreadLocal 暴露当前用户。在拦截器进入时 set，请求结束 clear。
 */
public final class CurrentUserHolder {
    private static final ThreadLocal<CurrentUser> HOLDER = new ThreadLocal<>();

    private CurrentUserHolder() {}

    public static void set(CurrentUser u) {
        HOLDER.set(u);
    }

    public static CurrentUser get() {
        return HOLDER.get();
    }

    public static CurrentUser require() {
        CurrentUser u = HOLDER.get();
        if (u == null) {
            throw new cn.chocwell.inpatient.common.api.BusinessException(
                    cn.chocwell.inpatient.common.api.ErrorCode.UNAUTHORIZED);
        }
        return u;
    }

    public static void clear() {
        HOLDER.remove();
    }
}

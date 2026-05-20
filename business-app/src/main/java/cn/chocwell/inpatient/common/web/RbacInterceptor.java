package cn.chocwell.inpatient.common.web;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerInterceptor;

@Component
public class RbacInterceptor implements HandlerInterceptor {
    @Override
    public boolean preHandle(HttpServletRequest req, HttpServletResponse resp, Object handler) {
        if (!(handler instanceof HandlerMethod hm)) return true;

        RequiresPermission rp = hm.getMethodAnnotation(RequiresPermission.class);
        if (rp == null) rp = hm.getBeanType().getAnnotation(RequiresPermission.class);
        if (rp == null) return true;

        CurrentUser u = CurrentUserHolder.get();
        if (u == null) throw new BusinessException(ErrorCode.UNAUTHORIZED);
        if (u.isSuperAdmin()) return true;

        String[] perms = rp.value();
        boolean ok = rp.all() ? allOf(u, perms) : anyOf(u, perms);
        if (!ok) throw new BusinessException(ErrorCode.FORBIDDEN, "缺少权限：" + String.join(",", perms));
        return true;
    }

    private boolean anyOf(CurrentUser u, String[] perms) {
        for (String p : perms) if (u.hasPermission(p)) return true;
        return false;
    }

    private boolean allOf(CurrentUser u, String[] perms) {
        for (String p : perms) if (!u.hasPermission(p)) return false;
        return true;
    }
}

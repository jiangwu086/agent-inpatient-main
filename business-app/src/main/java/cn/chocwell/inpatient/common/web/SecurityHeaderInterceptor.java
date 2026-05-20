package cn.chocwell.inpatient.common.web;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

/**
 * 全局安全响应头拦截器。
 * - X-Content-Type-Options: nosniff       —— 防 MIME 嗅探
 * - X-Frame-Options: DENY                  —— 防点击劫持
 * - Referrer-Policy: no-referrer           —— 减少 Referer 泄露
 * - X-XSS-Protection: 0                    —— 现代浏览器禁用旧 XSS filter，避免误伤
 * - Strict-Transport-Security: 仅在 https 请求下输出（私有化场景常裸 http）
 *
 * 注意：CORS 头由 WebMvcConfig.addCorsMappings 统一处理；此处不重复。
 */
@Component
public class SecurityHeaderInterceptor implements HandlerInterceptor {

    @Override
    public boolean preHandle(HttpServletRequest req, HttpServletResponse resp, Object handler) {
        // 部分容器可能已设置；用 setHeader 覆盖以保证一致性
        resp.setHeader("X-Content-Type-Options", "nosniff");
        resp.setHeader("X-Frame-Options", "DENY");
        resp.setHeader("Referrer-Policy", "no-referrer");
        resp.setHeader("X-XSS-Protection", "0");
        if (req.isSecure()) {
            resp.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
        }
        return true;
    }
}

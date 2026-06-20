package cn.chocwell.inpatient.common.web;

import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.api.Result;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Duration;

/**
 * 登录 endpoint 的 IP 维度速率限制。
 * 每 IP 每分钟最多 N 次 /api/v1/iam/auth/login* 请求，超出返 429。
 *
 * 防御：单 IP 对 100 个账号挨个试密码（每个不超过 5 次的账号锁定阈值）。
 *
 * 失败开放（Redis 挂时不拦截，业务自己有 lockout 兜底）。
 */
@Component
public class LoginRateLimitFilter extends OncePerRequestFilter {
    private static final Logger log = LoggerFactory.getLogger(LoginRateLimitFilter.class);

    private final StringRedisTemplate redis;
    private final ObjectMapper om;

    @Value("${chocwell.auth.login-rate.per-ip-per-min:30}")
    private int maxPerMin;

    public LoginRateLimitFilter(StringRedisTemplate redis, ObjectMapper om) {
        this.redis = redis;
        this.om = om;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String uri = request.getRequestURI();
        return !(uri != null && uri.startsWith("/api/v1/iam/auth/login"));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse resp, FilterChain chain)
            throws ServletException, IOException {
        String ip = clientIp(req);
        String key = "iam:login:rate:" + ip;
        long n;
        try {
            Long v = redis.opsForValue().increment(key);
            n = v == null ? 0 : v;
            if (n == 1L) {
                redis.expire(key, Duration.ofSeconds(60));
            }
        } catch (Exception e) {
            // Redis 不可用 → 跳过限流，由 AuthService 的 username lockout 兜底
            log.warn("[rate-limit] redis 不可用，跳过: {}", e.getMessage());
            chain.doFilter(req, resp);
            return;
        }
        if (n > maxPerMin) {
            resp.setStatus(429);
            resp.setContentType("application/json;charset=UTF-8");
            resp.getWriter().write(om.writeValueAsString(
                Result.error(ErrorCode.IAM_USER_LOCKED, "登录请求过于频繁，请稍后再试")));
            return;
        }
        chain.doFilter(req, resp);
    }

    private static String clientIp(HttpServletRequest req) {
        // 信任反代头（X-Forwarded-For），但生产应在 nginx 层把 set_real_ip_from 配上
        String xff = req.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) {
            int comma = xff.indexOf(',');
            return (comma > 0 ? xff.substring(0, comma) : xff).trim();
        }
        return req.getRemoteAddr();
    }
}

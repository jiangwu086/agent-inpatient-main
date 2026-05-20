package cn.chocwell.inpatient.common.web;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import java.util.Deque;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentLinkedDeque;

/**
 * 简单内存版滑动窗口限流。Key = user+endpoint，窗口 1s，超 default-qps 返 429。
 */
@Component
public class RateLimitInterceptor implements HandlerInterceptor {
    private final ConcurrentHashMap<String, Deque<Long>> store = new ConcurrentHashMap<>();
    private final boolean enabled;
    private final int defaultQps;
    private static final long WINDOW_MS = 1000L;

    public RateLimitInterceptor(@Value("${chocwell.rate-limit.enabled:true}") boolean enabled,
                                @Value("${chocwell.rate-limit.default-qps:30}") int defaultQps) {
        this.enabled = enabled;
        this.defaultQps = Math.max(1, defaultQps);
    }

    @Override
    public boolean preHandle(HttpServletRequest req, HttpServletResponse resp, Object handler) {
        if (!enabled) return true;
        CurrentUser u = CurrentUserHolder.get();
        String key = (u == null ? "anon:" + req.getRemoteAddr() : "u:" + u.getId()) + ":" + req.getRequestURI();

        Deque<Long> q = store.computeIfAbsent(key, k -> new ConcurrentLinkedDeque<>());
        long now = System.currentTimeMillis();
        synchronized (q) {
            while (!q.isEmpty() && now - q.peekFirst() > WINDOW_MS) q.pollFirst();
            if (q.size() >= defaultQps) {
                throw new BusinessException(ErrorCode.RATE_LIMIT);
            }
            q.addLast(now);
        }
        return true;
    }
}

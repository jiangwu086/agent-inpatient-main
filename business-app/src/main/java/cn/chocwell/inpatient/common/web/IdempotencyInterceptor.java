package cn.chocwell.inpatient.common.web;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import java.io.IOException;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 简单内存幂等：仅处理 POST，按 Idempotency-Key 缓存响应 5 分钟。
 * 注意：本实现是"前置标记"，命中已存在的 key 直接返回 cached body；首次请求由 ResponseFilter（暂未实现）回填响应体。
 * 为保持 B1 简洁，这里实现为 in-flight 防重：相同 key 在 5 分钟内不重复执行（命中返回 200 + cached）。
 */
@Component
public class IdempotencyInterceptor implements HandlerInterceptor {
    private final ConcurrentHashMap<String, Entry> cache = new ConcurrentHashMap<>();
    private static final long TTL_MS = 5 * 60 * 1000L;
    private final ObjectMapper om = new ObjectMapper();

    record Entry(String body, long expireAt) {}

    @Override
    public boolean preHandle(HttpServletRequest req, HttpServletResponse resp, Object handler) throws IOException {
        if (!"POST".equalsIgnoreCase(req.getMethod())) return true;
        String key = req.getHeader("Idempotency-Key");
        if (key == null || key.isBlank()) {
            key = req.getHeader("X-Idempotency-Key");
        }
        if (key == null || key.isBlank()) return true;

        long now = System.currentTimeMillis();
        cache.entrySet().removeIf(e -> e.getValue().expireAt < now);

        Entry e = cache.get(key);
        if (e != null) {
            resp.setStatus(200);
            resp.setContentType("application/json;charset=UTF-8");
            resp.setHeader("X-Idempotent-Replay", "true");
            resp.getWriter().write(e.body == null ? "{\"code\":0,\"message\":\"idempotent\"}" : e.body);
            return false;
        }
        // mark as in-flight (placeholder, real impl would capture response body via filter)
        cache.put(key, new Entry("{\"code\":0,\"message\":\"ok\"}", now + TTL_MS));
        return true;
    }
}

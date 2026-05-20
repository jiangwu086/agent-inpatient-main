package cn.chocwell.inpatient.common.web;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.concurrent.ConcurrentHashMap;

/**
 * JWT jti 黑名单。优先用 Redis，未注入时退化为内存（仅开发/测试）。
 */
@Component
public class TokenBlacklist {
    @Autowired(required = false)
    private StringRedisTemplate redis;

    private final ConcurrentHashMap<String, Long> mem = new ConcurrentHashMap<>();

    private static final String KEY = "iam:jti:blacklist:";

    public void revoke(String jti, long ttlSeconds) {
        if (jti == null) return;
        if (redis != null) {
            try {
                redis.opsForValue().set(KEY + jti, "1", Duration.ofSeconds(Math.max(1, ttlSeconds)));
                return;
            } catch (Exception ignored) {
                // fall through to mem
            }
        }
        mem.put(jti, System.currentTimeMillis() + ttlSeconds * 1000L);
    }

    public boolean isRevoked(String jti) {
        if (jti == null) return false;
        if (redis != null) {
            try {
                Boolean b = redis.hasKey(KEY + jti);
                return Boolean.TRUE.equals(b);
            } catch (Exception ignored) {}
        }
        Long exp = mem.get(jti);
        if (exp == null) return false;
        if (exp < System.currentTimeMillis()) {
            mem.remove(jti);
            return false;
        }
        return true;
    }
}

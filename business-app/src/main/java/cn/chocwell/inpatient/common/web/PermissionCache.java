package cn.chocwell.inpatient.common.web;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 用户权限集合缓存。Redis: user:perms:{uid} JSON，TTL 10 min。
 */
@Component
public class PermissionCache {
    @Autowired(required = false)
    private StringRedisTemplate redis;

    private final ObjectMapper om = new ObjectMapper();

    private final ConcurrentHashMap<Long, Entry> mem = new ConcurrentHashMap<>();
    private static final String KEY_PERM = "user:perms:";
    private static final String KEY_ROLE = "user:roles:";
    private static final long TTL_SECONDS = 600;

    record Entry(Set<String> perms, Set<String> roles, long expireAt) {}

    public Set<String> getPerms(Long uid) {
        if (uid == null) return null;
        if (redis != null) {
            try {
                String s = redis.opsForValue().get(KEY_PERM + uid);
                if (s != null) return new HashSet<>(om.readValue(s, new TypeReference<List<String>>() {}));
            } catch (Exception ignored) {}
        }
        Entry e = mem.get(uid);
        if (e != null && e.expireAt > System.currentTimeMillis()) return e.perms;
        return null;
    }

    public Set<String> getRoles(Long uid) {
        if (uid == null) return null;
        if (redis != null) {
            try {
                String s = redis.opsForValue().get(KEY_ROLE + uid);
                if (s != null) return new HashSet<>(om.readValue(s, new TypeReference<List<String>>() {}));
            } catch (Exception ignored) {}
        }
        Entry e = mem.get(uid);
        if (e != null && e.expireAt > System.currentTimeMillis()) return e.roles;
        return null;
    }

    public void put(Long uid, Set<String> perms, Set<String> roles) {
        if (uid == null) return;
        if (redis != null) {
            try {
                redis.opsForValue().set(KEY_PERM + uid,
                        om.writeValueAsString(new ArrayList<>(perms)),
                        Duration.ofSeconds(TTL_SECONDS));
                redis.opsForValue().set(KEY_ROLE + uid,
                        om.writeValueAsString(new ArrayList<>(roles)),
                        Duration.ofSeconds(TTL_SECONDS));
                return;
            } catch (Exception ignored) {}
        }
        mem.put(uid, new Entry(perms, roles, System.currentTimeMillis() + TTL_SECONDS * 1000));
    }

    public void evict(Long uid) {
        if (uid == null) return;
        if (redis != null) {
            try {
                redis.delete(KEY_PERM + uid);
                redis.delete(KEY_ROLE + uid);
            } catch (Exception ignored) {}
        }
        mem.remove(uid);
    }

    public void evictAll() {
        if (redis != null) {
            try {
                Set<String> keys = redis.keys(KEY_PERM + "*");
                if (keys != null && !keys.isEmpty()) redis.delete(keys);
                Set<String> rkeys = redis.keys(KEY_ROLE + "*");
                if (rkeys != null && !rkeys.isEmpty()) redis.delete(rkeys);
            } catch (Exception ignored) {}
        }
        mem.clear();
    }
}

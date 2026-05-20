package cn.chocwell.inpatient.iam.service;

import cn.chocwell.inpatient.common.web.CurrentUser;
import cn.chocwell.inpatient.common.web.PermissionCache;
import cn.chocwell.inpatient.iam.entity.User;
import cn.chocwell.inpatient.iam.mapper.UserMapper;
import org.springframework.stereotype.Component;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * 拦截器在每次请求中按 token 把 CurrentUser 装配出来。
 * 命中 Redis/内存缓存则跳过 DB。
 */
@Component
public class UserContextLoader {

    private final UserMapper userMapper;
    private final PermissionCache cache;

    public UserContextLoader(UserMapper userMapper, PermissionCache cache) {
        this.userMapper = userMapper;
        this.cache = cache;
    }

    public CurrentUser load(Long userId, String username, String jti, String sessionId) {
        if (userId == null) return null;
        Set<String> perms = cache.getPerms(userId);
        Set<String> roles = cache.getRoles(userId);
        if (perms == null || roles == null) {
            List<String> pl = userMapper.selectPermissionsByUserId(userId);
            List<String> rl = userMapper.selectRoleCodesByUserId(userId);
            perms = pl == null ? Set.of() : new HashSet<>(pl);
            roles = rl == null ? Set.of() : new HashSet<>(rl);
            cache.put(userId, perms, roles);
        }
        User u = userMapper.selectById(userId);
        String dn = u == null ? username : (u.getDisplayName() == null ? u.getUsername() : u.getDisplayName());
        Long primaryDeptId = null;
        // primary dept query lightly—optional, can be added later
        return new CurrentUser(userId, username, dn, primaryDeptId, roles, perms, jti, sessionId);
    }
}

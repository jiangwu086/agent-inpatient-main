package cn.chocwell.inpatient.common.web;

import java.util.Set;

/**
 * 当前用户上下文（拦截器解析 token 后注入 ThreadLocal）。
 */
public class CurrentUser {
    private final Long id;
    private final String username;
    private final String displayName;
    private final Long primaryDeptId;
    private final Set<String> roleCodes;
    private final Set<String> permissions;
    private final String jti;
    private final String sessionId;

    public CurrentUser(Long id, String username, String displayName, Long primaryDeptId,
                       Set<String> roleCodes, Set<String> permissions, String jti, String sessionId) {
        this.id = id;
        this.username = username;
        this.displayName = displayName;
        this.primaryDeptId = primaryDeptId;
        this.roleCodes = roleCodes;
        this.permissions = permissions;
        this.jti = jti;
        this.sessionId = sessionId;
    }

    public Long getId() { return id; }
    public String getUsername() { return username; }
    public String getDisplayName() { return displayName; }
    public Long getPrimaryDeptId() { return primaryDeptId; }
    public Set<String> getRoleCodes() { return roleCodes; }
    public Set<String> getPermissions() { return permissions; }
    public String getJti() { return jti; }
    public String getSessionId() { return sessionId; }

    public boolean isSuperAdmin() {
        return roleCodes != null && roleCodes.contains("super_admin");
    }

    public boolean hasPermission(String code) {
        if (isSuperAdmin()) return true;
        return permissions != null && permissions.contains(code);
    }
}

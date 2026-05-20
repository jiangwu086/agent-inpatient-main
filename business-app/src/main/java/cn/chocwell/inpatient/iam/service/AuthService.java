package cn.chocwell.inpatient.iam.service;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.util.IdGenerator;
import cn.chocwell.inpatient.common.web.CurrentUser;
import cn.chocwell.inpatient.common.web.JwtService;
import cn.chocwell.inpatient.common.web.PermissionCache;
import cn.chocwell.inpatient.common.web.TokenBlacklist;
import cn.chocwell.inpatient.iam.dto.LoginRequest;
import cn.chocwell.inpatient.iam.dto.LoginResponse;
import cn.chocwell.inpatient.iam.dto.SsoLoginRequest;
import cn.chocwell.inpatient.iam.dto.UserDto;
import cn.chocwell.inpatient.iam.entity.User;
import cn.chocwell.inpatient.iam.entity.UserLoginHistory;
import cn.chocwell.inpatient.iam.entity.UserSession;
import cn.chocwell.inpatient.iam.mapper.UserLoginHistoryMapper;
import cn.chocwell.inpatient.iam.mapper.UserMapper;
import cn.chocwell.inpatient.iam.mapper.UserSessionMapper;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
public class AuthService {

    private final UserMapper userMapper;
    private final UserSessionMapper sessionMapper;
    private final UserLoginHistoryMapper loginHistoryMapper;
    private final UserService userService;
    private final PasswordEncoder pwd;
    private final JwtService jwt;
    private final PermissionCache cache;
    private final TokenBlacklist blacklist;
    private final IdGenerator idGen;

    public AuthService(UserMapper userMapper, UserSessionMapper sessionMapper,
                       UserLoginHistoryMapper loginHistoryMapper, UserService userService,
                       PasswordEncoder pwd, JwtService jwt, PermissionCache cache,
                       TokenBlacklist blacklist, IdGenerator idGen) {
        this.userMapper = userMapper;
        this.sessionMapper = sessionMapper;
        this.loginHistoryMapper = loginHistoryMapper;
        this.userService = userService;
        this.pwd = pwd;
        this.jwt = jwt;
        this.cache = cache;
        this.blacklist = blacklist;
        this.idGen = idGen;
    }

    @Transactional
    public LoginResponse login(LoginRequest req, HttpServletRequest http) {
        User u = userService.findByUsername(req.getUsername());
        if (u == null) throw new BusinessException(ErrorCode.IAM_BAD_CREDENTIALS);
        if (!pwd.matches(req.getPassword(), u.getPasswordHash())) {
            recordLogin(u.getId(), http, "failure", "bad_credentials");
            throw new BusinessException(ErrorCode.IAM_BAD_CREDENTIALS);
        }
        return finalizeLogin(u, http);
    }

    @Transactional
    public LoginResponse ssoLogin(SsoLoginRequest req, HttpServletRequest http) {
        // 占位实现：B1 阶段未对接真实 SSO；首版按 ticket 直接当 username 匹配（仅 dev）。
        // 正式实现详见 §0.5.6（CAS/OAuth2/OIDC/AD-LDAP/SAML 多 provider 路由）。
        if (req.getTicket() == null || req.getTicket().isBlank()) {
            throw new BusinessException(ErrorCode.IAM_SSO_INVALID);
        }
        String pseudoUsername = req.getTicket().contains(":") ?
                req.getTicket().substring(req.getTicket().indexOf(':') + 1) : req.getTicket();
        User u = userService.findByUsername(pseudoUsername);
        if (u == null) throw new BusinessException(ErrorCode.IAM_SSO_INVALID, "票据用户未找到");
        return finalizeLogin(u, http);
    }

    private LoginResponse finalizeLogin(User u, HttpServletRequest http) {
        if ("disabled".equals(u.getStatus())) throw new BusinessException(ErrorCode.IAM_USER_DISABLED);
        if ("locked".equals(u.getStatus())) throw new BusinessException(ErrorCode.IAM_USER_LOCKED);

        // create session
        String sid = UUID.randomUUID().toString().replace("-", "");
        UserSession s = new UserSession();
        s.setId(sid);
        s.setUserId(u.getId());
        s.setIp(http == null ? null : http.getRemoteAddr());
        s.setUserAgent(http == null ? null : http.getHeader("User-Agent"));
        s.setLoggedInAt(OffsetDateTime.now());
        s.setLastActiveAt(OffsetDateTime.now());
        s.setExpiresAt(OffsetDateTime.now().plusSeconds(jwt.getExpireSeconds()));
        sessionMapper.insert(s);

        // refresh perm cache
        List<String> perms = userMapper.selectPermissionsByUserId(u.getId());
        List<String> roles = userMapper.selectRoleCodesByUserId(u.getId());
        Set<String> permSet = perms == null ? Set.of() : new HashSet<>(perms);
        Set<String> roleSet = roles == null ? Set.of() : new HashSet<>(roles);
        cache.put(u.getId(), permSet, roleSet);

        // last login + history
        u.setLastLoginAt(OffsetDateTime.now());
        userMapper.updateById(u);
        recordLogin(u.getId(), http, "success", null);

        String token = jwt.issue(u.getId(), u.getUsername(), sid, null);
        LoginResponse resp = new LoginResponse();
        resp.setAccessToken(token);
        resp.setExpiresIn(jwt.getExpireSeconds());
        resp.setSessionId(sid);

        UserDto ud = new UserDto();
        ud.setId(u.getId());
        ud.setUsername(u.getUsername());
        ud.setDisplayName(u.getDisplayName());
        ud.setAvatarUrl(u.getAvatarUrl());
        ud.setStatus(u.getStatus());
        ud.setRoleIds(List.copyOf(roleSet));
        ud.setPermissions(List.copyOf(permSet));
        resp.setUser(ud);
        return resp;
    }

    public void logout(CurrentUser cu) {
        if (cu == null) return;
        if (cu.getJti() != null) {
            blacklist.revoke(cu.getJti(), jwt.getExpireSeconds());
        }
        if (cu.getSessionId() != null) {
            UserSession s = sessionMapper.selectById(cu.getSessionId());
            if (s != null) {
                s.setRevokedAt(OffsetDateTime.now());
                sessionMapper.updateById(s);
            }
        }
        cache.evict(cu.getId());
    }

    private void recordLogin(Long userId, HttpServletRequest http, String result, String reason) {
        try {
            UserLoginHistory h = new UserLoginHistory();
            h.setId(idGen.nextId());
            h.setUserId(userId);
            h.setOccurredAt(OffsetDateTime.now());
            h.setIp(http == null ? null : http.getRemoteAddr());
            h.setUserAgent(http == null ? null : http.getHeader("User-Agent"));
            h.setResult(result);
            h.setReason(reason);
            loginHistoryMapper.insert(h);
        } catch (Exception ignored) {}
    }
}

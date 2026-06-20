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
import cn.chocwell.inpatient.settings.entity.SysAlert;
import cn.chocwell.inpatient.settings.mapper.SysAlertMapper;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);

    private final UserMapper userMapper;
    private final UserSessionMapper sessionMapper;
    private final UserLoginHistoryMapper loginHistoryMapper;
    private final UserService userService;
    private final PasswordEncoder pwd;
    private final JwtService jwt;
    private final PermissionCache cache;
    private final TokenBlacklist blacklist;
    private final IdGenerator idGen;
    private final StringRedisTemplate redis;
    private final SysAlertMapper sysAlertMapper;
    private final org.springframework.jdbc.core.JdbcTemplate jdbc;

    @Value("${chocwell.auth.lockout.max-failures:5}")
    private int lockoutMaxFailures;

    @Value("${chocwell.auth.lockout.window-seconds:1800}")
    private long lockoutWindowSeconds;

    @Value("${chocwell.auth.lockout.duration-seconds:1800}")
    private long lockoutDurationSeconds;

    private final CaptchaService captcha;

    public AuthService(UserMapper userMapper, UserSessionMapper sessionMapper,
                       UserLoginHistoryMapper loginHistoryMapper, UserService userService,
                       PasswordEncoder pwd, JwtService jwt, PermissionCache cache,
                       TokenBlacklist blacklist, IdGenerator idGen,
                       StringRedisTemplate redis, SysAlertMapper sysAlertMapper,
                       org.springframework.jdbc.core.JdbcTemplate jdbc,
                       CaptchaService captcha) {
        this.jdbc = jdbc;
        this.userMapper = userMapper;
        this.sessionMapper = sessionMapper;
        this.loginHistoryMapper = loginHistoryMapper;
        this.userService = userService;
        this.pwd = pwd;
        this.jwt = jwt;
        this.cache = cache;
        this.blacklist = blacklist;
        this.idGen = idGen;
        this.redis = redis;
        this.sysAlertMapper = sysAlertMapper;
        this.captcha = captcha;
    }

    @Transactional
    public LoginResponse login(LoginRequest req, HttpServletRequest http) {
        String username = req.getUsername() == null ? "" : req.getUsername().trim();
        // 图形验证码先校验：通不过直接拒，避免拿来当撞库通道
        if (req.getCaptchaId() == null || req.getCaptcha() == null ||
                !captcha.verifyAndConsume(req.getCaptchaId(), req.getCaptcha())) {
            throw new BusinessException(ErrorCode.IAM_BAD_CREDENTIALS, "验证码错误或已过期");
        }
        // 锁定检查（按用户名，对不存在用户也计数，防枚举）
        if (isLocked(username)) {
            long remain = lockoutRemainSeconds(username);
            throw new BusinessException(ErrorCode.IAM_USER_LOCKED,
                    "账号已被锁定，请 " + Math.max(1, remain / 60) + " 分钟后再试");
        }
        User u = userService.findByUsername(username);
        if (u == null) {
            recordFailure(username, null, http, "user_not_found");
            throw new BusinessException(ErrorCode.IAM_BAD_CREDENTIALS);
        }
        if (!pwd.matches(req.getPassword(), u.getPasswordHash())) {
            recordFailure(username, u.getId(), http, "bad_credentials");
            recordLogin(u.getId(), http, "failure", "bad_credentials");
            throw new BusinessException(ErrorCode.IAM_BAD_CREDENTIALS);
        }
        // 登录成功，清失败计数
        clearFailureCounter(username);

        // MFA 第二步：如果用户启用了 MFA，先签发短期 mfaSessionToken，
        // 让前端跳到 TOTP 输入页。
        if (Boolean.TRUE.equals(u.getMfaEnabled()) &&
                u.getMfaSecretEncrypted() != null && !u.getMfaSecretEncrypted().isBlank()) {
            String mfaToken = "mfa_" + java.util.UUID.randomUUID().toString().replace("-", "");
            try {
                redis.opsForValue().set("iam:mfa:session:" + mfaToken,
                        String.valueOf(u.getId()), java.time.Duration.ofMinutes(5));
            } catch (Exception ignore) {
                // Redis 挂了仍允许走主流程降级（也可改成拒绝登录，更安全）
            }
            LoginResponse out = new LoginResponse();
            out.setMfaRequired(true);
            out.setMfaSessionToken(mfaToken);
            return out;
        }

        return finalizeLogin(u, http);
    }

    /**
     * MFA 第二步：用 mfaSessionToken + (6 位 TOTP code 或 备份码) 换 access token。
     */
    @Transactional
    public LoginResponse verifyMfa(String mfaSessionToken, String code,
                                    HttpServletRequest http, TotpService totp,
                                    cn.chocwell.inpatient.settings.util.CryptoUtil crypto) {
        if (mfaSessionToken == null || code == null) {
            throw new BusinessException(ErrorCode.IAM_BAD_CREDENTIALS, "缺 mfaSessionToken 或 code");
        }
        String key = "iam:mfa:session:" + mfaSessionToken;
        String userIdStr;
        try {
            userIdStr = redis.opsForValue().get(key);
        } catch (Exception e) {
            throw new BusinessException(ErrorCode.IAM_BAD_CREDENTIALS, "MFA session 不可用");
        }
        if (userIdStr == null) {
            throw new BusinessException(ErrorCode.IAM_BAD_CREDENTIALS, "MFA session 已过期，请重新登录");
        }
        Long userId = Long.valueOf(userIdStr);
        User u = userService.findById(userId);
        if (u == null) throw new BusinessException(ErrorCode.IAM_BAD_CREDENTIALS, "用户不存在");

        String trimmed = code.trim();
        boolean ok = false;

        // 6 位纯数字 → TOTP 路径
        if (trimmed.length() == 6 && trimmed.chars().allMatch(Character::isDigit)) {
            try {
                String secret = crypto.decrypt(u.getMfaSecretEncrypted());
                ok = totp.verify(secret, trimmed);
            } catch (Exception ignore) {}
        } else {
            // 否则当作备份码：sha256 后查 iam_user_mfa_recovery 且 used_at 为空
            String hash;
            try {
                hash = java.util.Base64.getEncoder().encodeToString(
                    java.security.MessageDigest.getInstance("SHA-256")
                        .digest(trimmed.getBytes(java.nio.charset.StandardCharsets.UTF_8)));
            } catch (Exception e) {
                throw new BusinessException(ErrorCode.IAM_BAD_CREDENTIALS, "无效备份码");
            }
            Integer rcId = jdbc.query(
                "SELECT id FROM iam_user_mfa_recovery WHERE user_id = ? AND code_hash = ? AND used_at IS NULL LIMIT 1",
                rs -> rs.next() ? rs.getInt(1) : null,
                userId, hash);
            if (rcId != null) {
                jdbc.update("UPDATE iam_user_mfa_recovery SET used_at = now() WHERE id = ?", rcId);
                ok = true;
            }
        }

        if (!ok) {
            recordFailure(u.getUsername(), userId, http, "mfa_bad_code");
            throw new BusinessException(ErrorCode.IAM_BAD_CREDENTIALS, "MFA 验证码或备份码错误");
        }
        try { redis.delete(key); } catch (Exception ignore) {}
        return finalizeLogin(u, http);
    }

    /** 管理员清掉某用户 MFA（用户手机丢了 + 备份码也丢了的兜底）。 */
    @Transactional
    public void adminResetMfa(Long targetUserId) {
        User u = userService.findById(targetUserId);
        if (u == null) throw new BusinessException(ErrorCode.NOT_FOUND, "用户不存在");
        u.setMfaEnabled(false);
        u.setMfaSecretEncrypted(null);
        userMapper.updateById(u);
        jdbc.update("DELETE FROM iam_user_mfa_recovery WHERE user_id = ?", targetUserId);
    }

    // -------- 账号失败锁定 --------

    private static String failKey(String username) { return "iam:login:fail:" + username.toLowerCase(); }
    private static String lockKey(String username) { return "iam:login:lock:" + username.toLowerCase(); }

    private boolean isLocked(String username) {
        if (username == null || username.isBlank()) return false;
        try {
            String v = redis.opsForValue().get(lockKey(username));
            return v != null;
        } catch (Exception e) {
            log.warn("[lockout] redis 读取失败，跳过锁定检查: {}", e.getMessage());
            return false;
        }
    }

    private long lockoutRemainSeconds(String username) {
        try {
            Long ttl = redis.getExpire(lockKey(username));
            return ttl == null ? 0 : Math.max(0, ttl);
        } catch (Exception e) {
            return 0;
        }
    }

    private void recordFailure(String username, Long userId, HttpServletRequest http, String reason) {
        if (username == null || username.isBlank()) return;
        try {
            String key = failKey(username);
            Long n = redis.opsForValue().increment(key);
            if (n != null && n == 1L) {
                redis.expire(key, Duration.ofSeconds(lockoutWindowSeconds));
            }
            if (n != null && n >= lockoutMaxFailures) {
                redis.opsForValue().set(lockKey(username), "1", Duration.ofSeconds(lockoutDurationSeconds));
                redis.delete(key);
                writeLockAlert(username, userId, http, reason, n);
            }
        } catch (Exception e) {
            log.warn("[lockout] redis 写入失败: {}", e.getMessage());
        }
    }

    private void clearFailureCounter(String username) {
        try {
            redis.delete(failKey(username));
        } catch (Exception ignored) {}
    }

    private void writeLockAlert(String username, Long userId, HttpServletRequest http, String reason, long count) {
        // 用原生 JDBC 写 sys_alert，labels_json 是 jsonb 必须用 ?::jsonb 转换
        try {
            String labelsJson = "{\"username\":\"" + username.replace("\"", "\\\"")
                    + "\",\"userId\":" + (userId == null ? "null" : userId)
                    + ",\"reason\":\"" + reason + "\"}";
            String msg = "账号连续 " + count + " 次登录失败，已锁定 "
                    + (lockoutDurationSeconds / 60) + " 分钟，username=" + username
                    + ", reason=" + reason
                    + (http == null ? "" : ", ip=" + http.getRemoteAddr());
            jdbc.update(
                "INSERT INTO sys_alert (id, alert_name, source, level, component, message, " +
                "labels_json, fired_at, status, notify_count, org_id) " +
                "VALUES (?, 'UserLoginLocked', 'application', 'warning', 'iam', ?, ?::jsonb, now(), 'active', 1, 1)",
                idGen.nextId(), msg, labelsJson);
        } catch (Exception e) {
            log.warn("[lockout] sys_alert 写入失败: {}", e.getMessage());
        }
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

    /** 强制 MFA 的角色（合规：高权限账号必须开二步验证）。 */
    @Value("${chocwell.auth.mfa-required-roles:super_admin,admin,chief_pharmacist,auditor}")
    private String mfaRequiredRolesStr;

    private LoginResponse finalizeLogin(User u, HttpServletRequest http) {
        if ("disabled".equals(u.getStatus())) throw new BusinessException(ErrorCode.IAM_USER_DISABLED);
        if ("locked".equals(u.getStatus())) throw new BusinessException(ErrorCode.IAM_USER_LOCKED);

        // 强制 MFA 策略：高权限角色但未开 MFA → 给个有 "mustEnableMfa" 标记的临时 token，前端跳启用页
        if (!Boolean.TRUE.equals(u.getMfaEnabled())) {
            List<String> roles = userMapper.selectRoleCodesByUserId(u.getId());
            Set<String> required = java.util.Arrays.stream(mfaRequiredRolesStr.split(","))
                .map(String::trim).filter(s -> !s.isEmpty()).collect(java.util.stream.Collectors.toSet());
            boolean mustEnable = roles != null && roles.stream().anyMatch(required::contains);
            if (mustEnable) {
                // 发一个临时 token，前端只能访问 MFA setup endpoint
                String sid2 = UUID.randomUUID().toString().replace("-", "");
                UserSession ts = new UserSession();
                ts.setId(sid2);
                ts.setUserId(u.getId());
                ts.setIp(http == null ? null : http.getRemoteAddr());
                ts.setLoggedInAt(OffsetDateTime.now());
                ts.setLastActiveAt(OffsetDateTime.now());
                ts.setExpiresAt(OffsetDateTime.now().plusMinutes(15));
                sessionMapper.insert(ts);
                cache.put(u.getId(), java.util.Set.of(), new java.util.HashSet<>(roles));
                String tmpToken = jwt.issue(u.getId(), u.getUsername(), sid2, null);
                LoginResponse out = new LoginResponse();
                out.setAccessToken(tmpToken);
                out.setTokenType("Bearer");
                out.setExpiresIn((long) 15 * 60);
                out.setSessionId(sid2);
                // 用一个 boolean field 表示必须设 MFA
                cn.chocwell.inpatient.iam.dto.UserDto ud = new cn.chocwell.inpatient.iam.dto.UserDto();
                ud.setId(u.getId());
                ud.setUsername(u.getUsername());
                ud.setDisplayName(u.getDisplayName());
                ud.setMustEnableMfa(true);
                out.setUser(ud);
                return out;
            }
        }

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

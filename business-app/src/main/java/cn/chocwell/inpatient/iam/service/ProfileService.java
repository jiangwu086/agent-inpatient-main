package cn.chocwell.inpatient.iam.service;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.util.IdGenerator;
import cn.chocwell.inpatient.iam.dto.*;
import cn.chocwell.inpatient.iam.entity.*;
import cn.chocwell.inpatient.iam.mapper.*;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.OffsetDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class ProfileService {
    private final UserMapper userMapper;
    private final UserExtMapper userExtMapper;
    private final UserTokenMapper tokenMapper;
    private final UserSessionMapper sessionMapper;
    private final UserBindingMapper bindingMapper;
    private final UserPreferenceMapper prefMapper;
    private final UserCertificateMapper certMapper;
    private final IdGenerator idGen;
    private final PasswordEncoder pwd;
    private final ObjectMapper om = new ObjectMapper();
    private final SecureRandom rng = new SecureRandom();

    public ProfileService(UserMapper userMapper, UserExtMapper userExtMapper,
                          UserTokenMapper tokenMapper, UserSessionMapper sessionMapper,
                          UserBindingMapper bindingMapper, UserPreferenceMapper prefMapper,
                          UserCertificateMapper certMapper,
                          IdGenerator idGen, PasswordEncoder pwd) {
        this.userMapper = userMapper;
        this.userExtMapper = userExtMapper;
        this.tokenMapper = tokenMapper;
        this.sessionMapper = sessionMapper;
        this.bindingMapper = bindingMapper;
        this.prefMapper = prefMapper;
        this.certMapper = certMapper;
        this.idGen = idGen;
        this.pwd = pwd;
    }

    public UserProfileDto profile(Long userId) {
        Map<String, Object> row = userMapper.selectUserDetail(userId);
        if (row == null) throw new BusinessException(ErrorCode.IAM_USER_NOT_FOUND);
        UserProfileDto d = new UserProfileDto();
        d.setId(((Number) row.get("id")).longValue());
        d.setStaffNo((String) row.get("staffNo"));
        d.setUsername((String) row.get("username"));
        d.setDisplayName((String) row.get("displayName"));
        d.setGender((String) row.get("gender"));
        Object by = row.get("birthYear");
        if (by != null) d.setBirthYear(((Number) by).intValue());
        d.setEmail((String) row.get("email"));
        d.setPhone((String) row.get("phone"));
        d.setOfficeLocation((String) row.get("officeLocation"));
        d.setAvatarColor((String) row.get("avatarColor"));
        d.setTitle((String) row.get("title"));
        d.setBackupEmail((String) row.get("backupEmail"));
        d.setMfaEnabled((Boolean) row.get("mfaEnabled"));
        Object ja = row.get("joinedAt");
        if (ja instanceof OffsetDateTime) d.setJoinedAt((OffsetDateTime) ja);
        Object pa = row.get("passwordChangedAt");
        if (pa instanceof OffsetDateTime) d.setPasswordChangedAt((OffsetDateTime) pa);

        // certs
        d.setCertificates(certMapper.selectList(new QueryWrapper<UserCertificate>().eq("user_id", userId))
                .stream().map(c -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("name", c.getName());
                    m.put("no", c.getCertNo());
                    m.put("issuedAt", c.getIssuedAt());
                    return m;
                }).collect(Collectors.toList()));

        // tokens
        d.setTokens(tokenMapper.selectList(new QueryWrapper<UserToken>()
                        .eq("user_id", userId).isNull("revoked_at").orderByDesc("created_at"))
                .stream().map(this::toTokenDto).collect(Collectors.toList()));

        // sessions - 只取最近 20 条避免历史堆积渲染崩
        d.setSessions(sessionMapper.selectList(new QueryWrapper<UserSession>()
                        .eq("user_id", userId).isNull("revoked_at")
                        .orderByDesc("last_active_at")
                        .last("LIMIT 20"))
                .stream().map(s -> {
                    UserSessionDto sd = new UserSessionDto();
                    sd.setId(s.getId());
                    sd.setIp(s.getIp());
                    sd.setUserAgent(s.getUserAgent());
                    sd.setLocation(s.getLocation());
                    sd.setDevice(s.getDevice());
                    sd.setLoggedInAt(s.getLoggedInAt());
                    sd.setLastActiveAt(s.getLastActiveAt());
                    sd.setActive(s.getRevokedAt() == null);
                    return sd;
                }).collect(Collectors.toList()));

        // bindings
        d.setBindings(bindingMapper.selectList(new QueryWrapper<UserBinding>().eq("user_id", userId))
                .stream().map(b -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("provider", b.getProvider());
                    m.put("bound", b.getUnboundAt() == null);
                    m.put("account", b.getAccount());
                    m.put("boundAt", b.getBoundAt());
                    return m;
                }).collect(Collectors.toList()));

        return d;
    }

    @Transactional
    public void update(Long userId, UserProfileUpdateRequest req) {
        User u = userMapper.selectById(userId);
        if (u == null) throw new BusinessException(ErrorCode.IAM_USER_NOT_FOUND);
        if (req.getDisplayName() != null) u.setDisplayName(req.getDisplayName());
        if (req.getPhone() != null) u.setPhone(req.getPhone());
        if (req.getEmail() != null) u.setEmail(req.getEmail());
        userMapper.updateById(u);

        UserExt ext = new UserExt();
        ext.setUserId(userId);
        ext.setAvatarColor(req.getAvatarColor());
        ext.setOfficeLocation(req.getOfficeLocation());
        ext.setBirthYear(req.getBirthYear());
        ext.setBackupEmail(req.getBackupEmail());
        ext.setSecurityQuestion(req.getSecurityQuestion());
        userExtMapper.upsert(ext);
    }

    @Transactional
    public void changePassword(Long userId, ChangePasswordRequest req) {
        User u = userMapper.selectById(userId);
        if (u == null) throw new BusinessException(ErrorCode.IAM_USER_NOT_FOUND);
        if (!pwd.matches(req.getOldPassword(), u.getPasswordHash())) {
            throw new BusinessException(ErrorCode.IAM_BAD_CREDENTIALS, "原密码不正确");
        }
        u.setPasswordHash(pwd.encode(req.getNewPassword()));
        u.setPasswordChangedAt(OffsetDateTime.now());
        u.setMustChangePassword(false);
        userMapper.updateById(u);
    }

    public List<UserTokenDto> listTokens(Long userId) {
        return tokenMapper.selectList(new QueryWrapper<UserToken>()
                        .eq("user_id", userId).isNull("revoked_at").orderByDesc("created_at"))
                .stream().map(this::toTokenDto).collect(Collectors.toList());
    }

    @Transactional
    public UserTokenDto createToken(Long userId, UserTokenCreateRequest req) {
        UserToken t = new UserToken();
        t.setId(idGen.nextId());
        t.setUserId(userId);
        t.setName(req.getName());
        byte[] raw = new byte[32];
        rng.nextBytes(raw);
        String plain = Base64Url.encode(raw);
        t.setTokenPrefix(plain.substring(0, 8));
        t.setTokenHash(pwd.encode(plain));
        if (req.getScope() != null) t.setScope(req.getScope().toArray(new String[0]));
        t.setExpiresAt(req.getExpiresAt());
        tokenMapper.insert(t);

        UserTokenDto d = toTokenDto(t);
        d.setToken(plain); // 仅这次明文返回
        return d;
    }

    @Transactional
    public void revokeToken(Long userId, Long tokenId) {
        UserToken t = tokenMapper.selectById(tokenId);
        if (t == null || !Objects.equals(t.getUserId(), userId)) {
            throw new BusinessException(ErrorCode.IAM_TOKEN_NOT_FOUND);
        }
        t.setRevokedAt(OffsetDateTime.now());
        tokenMapper.updateById(t);
    }

    public List<UserSessionDto> listSessions(Long userId) {
        // 只取最近 20 条活跃 session，避免历史登录堆积导致前端渲染崩
        return sessionMapper.selectList(new QueryWrapper<UserSession>()
                        .eq("user_id", userId).isNull("revoked_at")
                        .orderByDesc("last_active_at")
                        .last("LIMIT 20"))
                .stream().map(s -> {
                    UserSessionDto sd = new UserSessionDto();
                    sd.setId(s.getId());
                    sd.setIp(s.getIp());
                    sd.setUserAgent(s.getUserAgent());
                    sd.setDevice(s.getDevice());
                    sd.setLoggedInAt(s.getLoggedInAt());
                    sd.setLastActiveAt(s.getLastActiveAt());
                    sd.setActive(true);
                    return sd;
                }).collect(Collectors.toList());
    }

    @Transactional
    public void revokeSession(Long userId, String sessionId) {
        UserSession s = sessionMapper.selectById(sessionId);
        if (s == null || !Objects.equals(s.getUserId(), userId)) {
            throw new BusinessException(ErrorCode.IAM_SESSION_NOT_FOUND);
        }
        s.setRevokedAt(OffsetDateTime.now());
        sessionMapper.updateById(s);
    }

    @Transactional
    public void bind(Long userId, String provider, String account) {
        UserBinding b = bindingMapper.selectOne(new QueryWrapper<UserBinding>()
                .eq("user_id", userId).eq("provider", provider).isNull("unbound_at"));
        if (b != null) {
            b.setAccount(account);
            b.setBoundAt(OffsetDateTime.now());
            bindingMapper.updateById(b);
        } else {
            b = new UserBinding();
            b.setId(idGen.nextId());
            b.setUserId(userId);
            b.setProvider(provider);
            b.setAccount(account);
            b.setBoundAt(OffsetDateTime.now());
            bindingMapper.insert(b);
        }
    }

    @Transactional
    public void unbind(Long userId, String provider) {
        UserBinding b = bindingMapper.selectOne(new QueryWrapper<UserBinding>()
                .eq("user_id", userId).eq("provider", provider).isNull("unbound_at"));
        if (b != null) {
            b.setUnboundAt(OffsetDateTime.now());
            bindingMapper.updateById(b);
        }
    }

    public PreferencesDto getPreferences(Long userId) {
        UserPreference p = prefMapper.selectByUserId(userId);
        PreferencesDto d = new PreferencesDto();
        if (p == null) return d;
        try {
            d.setAppearance(parse(p.getAppearanceJson()));
            d.setWorkScene(parse(p.getWorkSceneJson()));
            d.setDefaultView(parse(p.getDefaultViewJson()));
            d.setShortcuts(parse(p.getShortcutsJson()));
            d.setNotifications(parse(p.getNotificationsJson()));
            d.setData(parse(p.getDataJson()));
            d.setPrivacy(parse(p.getPrivacyJson()));
        } catch (Exception ignored) {}
        return d;
    }

    @Transactional
    public void savePreferences(Long userId, PreferencesDto req) {
        UserPreference p = new UserPreference();
        p.setUserId(userId);
        try {
            p.setAppearanceJson(write(req.getAppearance()));
            p.setWorkSceneJson(write(req.getWorkScene()));
            p.setDefaultViewJson(write(req.getDefaultView()));
            p.setShortcutsJson(write(req.getShortcuts()));
            p.setNotificationsJson(write(req.getNotifications()));
            p.setDataJson(write(req.getData()));
            p.setPrivacyJson(write(req.getPrivacy()));
        } catch (Exception e) {
            throw new BusinessException(ErrorCode.VALIDATION, "偏好 JSON 序列化失败: " + e.getMessage());
        }
        prefMapper.upsert(p);
    }

    private JsonNode parse(String s) throws Exception {
        if (s == null || s.isBlank()) return null;
        return om.readTree(s);
    }

    private String write(JsonNode n) throws Exception {
        if (n == null) return null;
        return om.writeValueAsString(n);
    }

    private UserTokenDto toTokenDto(UserToken t) {
        UserTokenDto d = new UserTokenDto();
        d.setId(String.valueOf(t.getId()));
        d.setName(t.getName());
        d.setToken(t.getTokenPrefix() == null ? null : t.getTokenPrefix() + "****");
        d.setCreatedAt(t.getCreatedAt());
        d.setLastUsedAt(t.getLastUsedAt());
        d.setExpiresAt(t.getExpiresAt());
        d.setScope(t.getScope() == null ? List.of() : Arrays.asList(t.getScope()));
        return d;
    }
}

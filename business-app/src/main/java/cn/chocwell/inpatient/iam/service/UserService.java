package cn.chocwell.inpatient.iam.service;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.util.IdGenerator;
import cn.chocwell.inpatient.common.web.PermissionCache;
import cn.chocwell.inpatient.iam.dto.*;
import cn.chocwell.inpatient.iam.entity.*;
import cn.chocwell.inpatient.iam.mapper.*;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class UserService {
    private final UserMapper userMapper;
    private final UserExtMapper userExtMapper;
    private final UserRoleMapper userRoleMapper;
    private final UserDeptMapper userDeptMapper;
    private final RoleMapper roleMapper;
    private final DeptMapper deptMapper;
    private final UserSessionMapper sessionMapper;
    private final UserLoginHistoryMapper loginHistoryMapper;
    private final RoleService roleService;
    private final IdGenerator idGen;
    private final PasswordEncoder pwd;
    private final PermissionCache cache;

    public UserService(UserMapper userMapper, UserExtMapper userExtMapper,
                       UserRoleMapper userRoleMapper, UserDeptMapper userDeptMapper,
                       RoleMapper roleMapper, DeptMapper deptMapper,
                       UserSessionMapper sessionMapper, UserLoginHistoryMapper loginHistoryMapper,
                       RoleService roleService, IdGenerator idGen, PasswordEncoder pwd,
                       PermissionCache cache) {
        this.userMapper = userMapper;
        this.userExtMapper = userExtMapper;
        this.userRoleMapper = userRoleMapper;
        this.userDeptMapper = userDeptMapper;
        this.roleMapper = roleMapper;
        this.deptMapper = deptMapper;
        this.sessionMapper = sessionMapper;
        this.loginHistoryMapper = loginHistoryMapper;
        this.roleService = roleService;
        this.idGen = idGen;
        this.pwd = pwd;
        this.cache = cache;
    }

    public PageResult<UserDto> page(long page, long size, String q, String status,
                                    String roleCode, Long deptId) {
        Page<Map<String, Object>> p = new Page<>(page, Math.min(200, size));
        var res = userMapper.selectUserPage(p, q, status, roleCode, deptId);
        List<UserDto> items = res.getRecords().stream().map(this::rowToUserDto).collect(Collectors.toList());
        return PageResult.of(items, res.getTotal(), res.getCurrent(), res.getSize());
    }

    public UserDetailDto detail(Long id) {
        Map<String, Object> row = userMapper.selectUserDetail(id);
        if (row == null) throw new BusinessException(ErrorCode.IAM_USER_NOT_FOUND);
        UserDetailDto d = new UserDetailDto();
        copyDtoFromRow(d, row);
        fillDerived(d, id);

        // sessions
        QueryWrapper<UserSession> sq = new QueryWrapper<UserSession>()
                .eq("user_id", id).isNull("revoked_at").orderByDesc("last_active_at");
        d.setSessions(sessionMapper.selectList(sq).stream().map(s -> {
            UserSessionDto sd = new UserSessionDto();
            sd.setId(s.getId());
            sd.setIp(s.getIp());
            sd.setLocation(s.getLocation());
            sd.setUserAgent(s.getUserAgent());
            sd.setDevice(s.getDevice());
            sd.setLoggedInAt(s.getLoggedInAt());
            sd.setLastActiveAt(s.getLastActiveAt());
            sd.setActive(s.getRevokedAt() == null);
            return sd;
        }).collect(Collectors.toList()));

        // login history (last 50)
        QueryWrapper<UserLoginHistory> hq = new QueryWrapper<UserLoginHistory>()
                .eq("user_id", id).orderByDesc("occurred_at").last("LIMIT 50");
        d.setLoginHistory(loginHistoryMapper.selectList(hq).stream().map(h -> {
            UserLoginRecordDto rd = new UserLoginRecordDto();
            rd.setTs(h.getOccurredAt());
            rd.setIp(h.getIp());
            rd.setDevice(h.getDevice());
            rd.setResult(h.getResult());
            rd.setReason(h.getReason());
            return rd;
        }).collect(Collectors.toList()));
        return d;
    }

    @Transactional
    public UserDetailDto create(UserCreateRequest req) {
        QueryWrapper<User> qw = new QueryWrapper<User>().eq("username", req.getUsername()).isNull("deleted_at");
        if (userMapper.selectCount(qw) > 0) throw new BusinessException(ErrorCode.IAM_USER_EXISTS);

        User u = new User();
        u.setId(idGen.nextId());
        u.setTenantId(1L);
        u.setUsername(req.getUsername());
        u.setPasswordHash(pwd.encode(req.getPassword()));
        u.setDisplayName(req.getDisplayName());
        u.setPhone(req.getPhone());
        u.setEmail(req.getEmail());
        u.setStaffNo(req.getStaffNo());
        u.setStatus(req.getStatus() == null ? "active" : req.getStatus());
        u.setSource("manual");
        u.setEditableLocally(true);
        u.setMfaEnabled(false);
        u.setMustChangePassword(false);
        u.setPasswordChangedAt(OffsetDateTime.now());
        userMapper.insert(u);

        UserExt ext = new UserExt();
        ext.setUserId(u.getId());
        ext.setTitle(req.getTitle());
        ext.setGender(req.getGender());
        ext.setAvatarColor(req.getAvatarColor());
        ext.setRemark(req.getRemark());
        ext.setJoinedAt(OffsetDateTime.now());
        userExtMapper.upsert(ext);

        bindRoles(u.getId(), req.getRoleIds());
        bindDepts(u.getId(), req.getPrimaryDeptId(), req.getExtraDeptIds());

        cache.evict(u.getId());
        return detail(u.getId());
    }

    @Transactional
    public UserDetailDto update(Long id, UserUpdateRequest req) {
        User u = userMapper.selectById(id);
        if (u == null) throw new BusinessException(ErrorCode.IAM_USER_NOT_FOUND);
        if (Boolean.FALSE.equals(u.getEditableLocally())) {
            throw new BusinessException(ErrorCode.FORBIDDEN, "HIS 同步用户不允许本地编辑");
        }
        if (req.getStaffNo() != null) u.setStaffNo(req.getStaffNo());
        if (req.getDisplayName() != null) u.setDisplayName(req.getDisplayName());
        if (req.getPhone() != null) u.setPhone(req.getPhone());
        if (req.getEmail() != null) u.setEmail(req.getEmail());
        if (req.getStatus() != null) u.setStatus(req.getStatus());
        if (req.getMustChangePassword() != null) u.setMustChangePassword(req.getMustChangePassword());
        userMapper.updateById(u);

        UserExt ext = new UserExt();
        ext.setUserId(id);
        ext.setTitle(req.getTitle());
        ext.setGender(req.getGender());
        ext.setAvatarColor(req.getAvatarColor());
        ext.setRemark(req.getRemark());
        userExtMapper.upsert(ext);

        if (req.getRoleIds() != null) {
            userRoleMapper.delete(new QueryWrapper<UserRole>().eq("user_id", id));
            bindRoles(id, req.getRoleIds());
        }
        if (req.getPrimaryDeptId() != null || req.getExtraDeptIds() != null) {
            userDeptMapper.delete(new QueryWrapper<UserDept>().eq("user_id", id));
            bindDepts(id, req.getPrimaryDeptId(), req.getExtraDeptIds());
        }
        cache.evict(id);
        return detail(id);
    }

    @Transactional
    public void delete(Long id) {
        if (userMapper.selectById(id) == null) throw new BusinessException(ErrorCode.IAM_USER_NOT_FOUND);
        userMapper.deleteById(id);
        cache.evict(id);
    }

    @Transactional
    public void resetPassword(Long id, UserResetPasswordRequest req) {
        User u = userMapper.selectById(id);
        if (u == null) throw new BusinessException(ErrorCode.IAM_USER_NOT_FOUND);
        u.setPasswordHash(pwd.encode(req.getNewPassword()));
        u.setPasswordChangedAt(OffsetDateTime.now());
        u.setMustChangePassword(Boolean.TRUE.equals(req.getMustChangePassword()));
        userMapper.updateById(u);
    }

    @Transactional
    public void setStatus(Long id, String status) {
        User u = userMapper.selectById(id);
        if (u == null) throw new BusinessException(ErrorCode.IAM_USER_NOT_FOUND);
        u.setStatus(status);
        userMapper.updateById(u);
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

    public Map<String, Object> syncHis() {
        // 占位：等 HIS connector 接入后实现
        return Map.of("synced", 0, "message", "HIS connector 暂未启用");
    }

    private void bindRoles(Long userId, List<String> roleCodes) {
        if (roleCodes == null || roleCodes.isEmpty()) return;
        List<Long> roleIds = roleService.resolveRoleIdsByCodes(roleCodes);
        for (Long rid : roleIds) {
            UserRole ur = new UserRole();
            ur.setId(idGen.nextId());
            ur.setUserId(userId);
            ur.setRoleId(rid);
            userRoleMapper.insert(ur);
        }
    }

    private void bindDepts(Long userId, Long primary, List<Long> extras) {
        if (primary != null) {
            UserDept ud = new UserDept();
            ud.setId(idGen.nextId());
            ud.setUserId(userId);
            ud.setDeptId(primary);
            ud.setIsPrimary(true);
            userDeptMapper.insert(ud);
        }
        if (extras != null) {
            for (Long did : extras) {
                if (Objects.equals(did, primary)) continue;
                UserDept ud = new UserDept();
                ud.setId(idGen.nextId());
                ud.setUserId(userId);
                ud.setDeptId(did);
                ud.setIsPrimary(false);
                userDeptMapper.insert(ud);
            }
        }
    }

    private void fillDerived(UserDto d, Long userId) {
        d.setRoleIds(userMapper.selectRoleCodesByUserId(userId));
        d.setRoleNames(loadRoleNames(d.getRoleIds()));
        d.setPermissions(userMapper.selectPermissionsByUserId(userId));
        List<Long> deptIds = userMapper.selectDeptIdsByUserId(userId);
        if (!deptIds.isEmpty()) {
            QueryWrapper<UserDept> q = new QueryWrapper<UserDept>().eq("user_id", userId);
            List<UserDept> uds = userDeptMapper.selectList(q);
            List<Long> primaryIds = uds.stream().filter(x -> Boolean.TRUE.equals(x.getIsPrimary()))
                    .map(UserDept::getDeptId).toList();
            Long primary = primaryIds.isEmpty() ? deptIds.get(0) : primaryIds.get(0);
            d.setPrimaryDeptId(primary);
            Dept p = deptMapper.selectById(primary);
            if (p != null) d.setPrimaryDeptName(p.getName());

            List<Long> extras = deptIds.stream().filter(x -> !Objects.equals(x, primary)).toList();
            d.setExtraDeptIds(extras);
            d.setExtraDeptNames(extras.stream().map(deptMapper::selectById)
                    .filter(Objects::nonNull).map(Dept::getName).collect(Collectors.toList()));
        }
    }

    private List<String> loadRoleNames(List<String> codes) {
        if (codes == null || codes.isEmpty()) return Collections.emptyList();
        return roleMapper.selectList(new QueryWrapper<Role>().in("code", codes).isNull("deleted_at"))
                .stream().map(Role::getName).collect(Collectors.toList());
    }

    private UserDto rowToUserDto(Map<String, Object> row) {
        UserDto d = new UserDto();
        copyDtoFromRow(d, row);
        Long id = ((Number) row.get("id")).longValue();
        fillDerived(d, id);
        return d;
    }

    private void copyDtoFromRow(UserDto d, Map<String, Object> row) {
        d.setId(((Number) row.get("id")).longValue());
        d.setUsername((String) row.get("username"));
        d.setDisplayName((String) row.get("displayName"));
        d.setStaffNo((String) row.get("staffNo"));
        d.setPhone((String) row.get("phone"));
        d.setEmail((String) row.get("email"));
        d.setAvatarUrl((String) row.get("avatarUrl"));
        d.setStatus((String) row.get("status"));
        d.setTitle((String) row.get("title"));
        d.setGender((String) row.get("gender"));
        d.setAvatarColor((String) row.get("avatarColor"));
        d.setLastLoginIp((String) row.get("lastLoginIp"));
        d.setRemark((String) row.get("remark"));
        d.setMfaEnabled((Boolean) row.get("mfaEnabled"));
        d.setMustChangePassword((Boolean) row.get("mustChangePassword"));
        d.setSource((String) row.get("source"));
        d.setSourceSystem((String) row.get("sourceSystem"));
        d.setSourceId((String) row.get("sourceId"));
        d.setSyncVersion((String) row.get("syncVersion"));
        d.setEditableLocally((Boolean) row.get("editableLocally"));
        d.setLastLoginAt(asOdt(row.get("lastLoginAt")));
        d.setJoinedAt(asOdt(row.get("joinedAt")));
        d.setSyncedAt(asOdt(row.get("syncedAt")));
    }

    private static OffsetDateTime asOdt(Object v) {
        if (v == null) return null;
        if (v instanceof OffsetDateTime o) return o;
        if (v instanceof java.sql.Timestamp t) return t.toInstant().atOffset(java.time.ZoneOffset.UTC);
        if (v instanceof java.util.Date d) return d.toInstant().atOffset(java.time.ZoneOffset.UTC);
        return null;
    }

    public User findByUsername(String username) {
        QueryWrapper<User> qw = new QueryWrapper<User>().eq("username", username).isNull("deleted_at");
        return userMapper.selectOne(qw);
    }

    public User findById(Long id) {
        if (id == null) return null;
        return userMapper.selectById(id);
    }
}

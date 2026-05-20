package cn.chocwell.inpatient.iam.service;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.util.IdGenerator;
import cn.chocwell.inpatient.common.web.CurrentUser;
import cn.chocwell.inpatient.common.web.CurrentUserHolder;
import cn.chocwell.inpatient.common.web.PermissionCache;
import cn.chocwell.inpatient.iam.dto.RoleCreateRequest;
import cn.chocwell.inpatient.iam.dto.RoleDetailDto;
import cn.chocwell.inpatient.iam.dto.RoleDto;
import cn.chocwell.inpatient.iam.dto.RoleUpdateRequest;
import cn.chocwell.inpatient.iam.entity.Permission;
import cn.chocwell.inpatient.iam.entity.Role;
import cn.chocwell.inpatient.iam.entity.RoleChangeLog;
import cn.chocwell.inpatient.iam.entity.RolePermission;
import cn.chocwell.inpatient.iam.mapper.*;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class RoleService {
    private final RoleMapper roleMapper;
    private final PermissionMapper permissionMapper;
    private final RolePermissionMapper rolePermMapper;
    private final RoleChangeLogMapper changeLogMapper;
    private final IdGenerator idGen;
    private final PermissionCache cache;

    public RoleService(RoleMapper roleMapper, PermissionMapper permissionMapper,
                       RolePermissionMapper rolePermMapper, RoleChangeLogMapper changeLogMapper,
                       IdGenerator idGen, PermissionCache cache) {
        this.roleMapper = roleMapper;
        this.permissionMapper = permissionMapper;
        this.rolePermMapper = rolePermMapper;
        this.changeLogMapper = changeLogMapper;
        this.idGen = idGen;
        this.cache = cache;
    }

    public List<RoleDto> list() {
        List<Map<String, Object>> rows = roleMapper.listRolesWithCounts();
        return rows.stream().map(this::rowToDto).collect(Collectors.toList());
    }

    public RoleDetailDto detail(String code) {
        Map<String, Object> row = roleMapper.selectRoleDetailByCode(code);
        if (row == null) throw new BusinessException(ErrorCode.IAM_ROLE_NOT_FOUND);
        RoleDetailDto d = new RoleDetailDto();
        copyBase(d, row);
        Long roleId = ((Number) row.get("id")).longValue();
        d.setPermissions(roleMapper.selectPermissionCodesByRoleId(roleId));

        QueryWrapper<RoleChangeLog> qw = new QueryWrapper<RoleChangeLog>()
                .eq("role_id", roleId).orderByDesc("changed_at").last("LIMIT 50");
        List<RoleChangeLog> logs = changeLogMapper.selectList(qw);
        d.setChangeLog(logs.stream().map(l -> {
            RoleDetailDto.RoleChangeDto c = new RoleDetailDto.RoleChangeDto();
            c.setTs(l.getChangedAt());
            c.setBy(String.valueOf(l.getChangedBy()));
            c.setAction(l.getAction());
            c.setDetail(l.getDetail());
            return c;
        }).collect(Collectors.toList()));
        return d;
    }

    @Transactional
    public RoleDto create(RoleCreateRequest req) {
        QueryWrapper<Role> qw = new QueryWrapper<Role>().eq("code", req.getCode()).isNull("deleted_at");
        if (roleMapper.selectCount(qw) > 0) {
            throw new BusinessException(ErrorCode.IAM_ROLE_EXISTS);
        }
        Role r = new Role();
        r.setId(idGen.nextId());
        r.setTenantId(1L);
        r.setCode(req.getCode());
        r.setName(req.getName());
        r.setDescription(req.getDescription());
        r.setIsSystem(false);
        r.setSortOrder(req.getSortOrder() == null ? 100 : req.getSortOrder());
        r.setStatus(req.getStatus() == null ? "active" : req.getStatus());
        roleMapper.insert(r);

        if (req.getPermissions() != null && !req.getPermissions().isEmpty()) {
            assignPermissions(r.getId(), req.getPermissions());
        }
        writeLog(r.getId(), "create", "创建角色 " + r.getCode());
        cache.evictAll();
        return detail(r.getCode());
    }

    @Transactional
    public RoleDto update(String code, RoleUpdateRequest req) {
        Map<String, Object> existing = roleMapper.selectRoleDetailByCode(code);
        if (existing == null) throw new BusinessException(ErrorCode.IAM_ROLE_NOT_FOUND);
        Long id = ((Number) existing.get("id")).longValue();
        if (Boolean.TRUE.equals(existing.get("isSystem")) && req.getStatus() != null) {
            // 系统角色仅允许调整描述/权限，禁用状态变更
        }
        Role r = roleMapper.selectById(id);
        if (req.getName() != null) r.setName(req.getName());
        if (req.getDescription() != null) r.setDescription(req.getDescription());
        if (req.getStatus() != null) r.setStatus(req.getStatus());
        if (req.getSortOrder() != null) r.setSortOrder(req.getSortOrder());
        roleMapper.updateById(r);

        if (req.getPermissions() != null) {
            QueryWrapper<RolePermission> dq = new QueryWrapper<RolePermission>().eq("role_id", id);
            rolePermMapper.delete(dq);
            assignPermissions(id, req.getPermissions());
            writeLog(id, "perm_change", "权限重新分配 " + req.getPermissions().size() + " 项");
        }
        if (req.getName() != null) writeLog(id, "rename", "改名为 " + req.getName());
        if (req.getStatus() != null) writeLog(id, "status_change", "状态变更 " + req.getStatus());
        cache.evictAll();
        return detail(code);
    }

    @Transactional
    public void delete(String code) {
        Map<String, Object> existing = roleMapper.selectRoleDetailByCode(code);
        if (existing == null) throw new BusinessException(ErrorCode.IAM_ROLE_NOT_FOUND);
        if (Boolean.TRUE.equals(existing.get("isSystem"))) {
            throw new BusinessException(ErrorCode.IAM_ROLE_SYSTEM);
        }
        Long id = ((Number) existing.get("id")).longValue();
        roleMapper.deleteById(id);
        writeLog(id, "delete", "软删除");
        cache.evictAll();
    }

    @Transactional
    public RoleDto duplicate(String code) {
        Map<String, Object> existing = roleMapper.selectRoleDetailByCode(code);
        if (existing == null) throw new BusinessException(ErrorCode.IAM_ROLE_NOT_FOUND);
        Long srcId = ((Number) existing.get("id")).longValue();
        Role src = roleMapper.selectById(srcId);

        Role copy = new Role();
        copy.setId(idGen.nextId());
        copy.setTenantId(src.getTenantId());
        copy.setCode(src.getCode() + "_copy_" + System.currentTimeMillis());
        copy.setName(src.getName() + " 副本");
        copy.setDescription(src.getDescription());
        copy.setIsSystem(false);
        copy.setSortOrder(src.getSortOrder());
        copy.setStatus("active");
        roleMapper.insert(copy);

        List<String> perms = roleMapper.selectPermissionCodesByRoleId(srcId);
        assignPermissions(copy.getId(), perms);
        writeLog(copy.getId(), "create", "复制自 " + src.getCode());
        return detail(copy.getCode());
    }

    private void assignPermissions(Long roleId, List<String> permCodes) {
        if (permCodes == null || permCodes.isEmpty()) return;
        QueryWrapper<Permission> qw = new QueryWrapper<Permission>().in("code", permCodes);
        List<Permission> all = permissionMapper.selectList(qw);
        for (Permission p : all) {
            RolePermission rp = new RolePermission();
            rp.setId(idGen.nextId());
            rp.setRoleId(roleId);
            rp.setPermissionId(p.getId());
            rolePermMapper.insert(rp);
        }
    }

    private void writeLog(Long roleId, String action, String detail) {
        RoleChangeLog l = new RoleChangeLog();
        l.setId(idGen.nextId());
        l.setRoleId(roleId);
        l.setAction(action);
        l.setDetail(detail);
        CurrentUser u = CurrentUserHolder.get();
        l.setChangedBy(u == null ? null : u.getId());
        l.setChangedAt(OffsetDateTime.now());
        changeLogMapper.insert(l);
    }

    private RoleDto rowToDto(Map<String, Object> row) {
        RoleDto d = new RoleDto();
        copyBase(d, row);
        Long id = ((Number) row.get("id")).longValue();
        d.setPermissions(roleMapper.selectPermissionCodesByRoleId(id));
        return d;
    }

    private void copyBase(RoleDto d, Map<String, Object> row) {
        String code = (String) row.get("code");
        d.setId(code);
        d.setCode(code);
        d.setName((String) row.get("name"));
        d.setDescription((String) row.get("description"));
        d.setIsSystem((Boolean) row.get("isSystem"));
        d.setStatus((String) row.get("status"));
        d.setCreatedBy((String) row.get("createdByName"));
        Object uc = row.get("userCount");
        d.setUserCount(uc == null ? 0 : ((Number) uc).intValue());
        Object ca = row.get("createdAt");
        if (ca instanceof OffsetDateTime) d.setCreatedAt((OffsetDateTime) ca);
        Object la = row.get("lastModifiedAt");
        if (la instanceof OffsetDateTime) d.setLastModifiedAt((OffsetDateTime) la);
    }

    public List<Long> resolveRoleIdsByCodes(Collection<String> codes) {
        if (codes == null || codes.isEmpty()) return Collections.emptyList();
        QueryWrapper<Role> qw = new QueryWrapper<Role>().in("code", codes).isNull("deleted_at");
        return roleMapper.selectList(qw).stream().map(Role::getId).collect(Collectors.toList());
    }
}

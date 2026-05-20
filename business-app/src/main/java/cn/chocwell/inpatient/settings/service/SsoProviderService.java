package cn.chocwell.inpatient.settings.service;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.settings.entity.SysSsoProvider;
import cn.chocwell.inpatient.settings.mapper.SysSsoProviderMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;

@Service
public class SsoProviderService {
    private final SysSsoProviderMapper mapper;

    public SsoProviderService(SysSsoProviderMapper mapper) {
        this.mapper = mapper;
    }

    public List<SysSsoProvider> list() {
        return mapper.selectList(new QueryWrapper<SysSsoProvider>().isNull("deleted_at").orderByAsc("id"));
    }

    public SysSsoProvider get(Long id) {
        SysSsoProvider p = mapper.selectById(id);
        if (p == null || p.getDeletedAt() != null) throw new BusinessException(ErrorCode.NOT_FOUND, "SSO provider 不存在");
        return p;
    }

    @Transactional
    public SysSsoProvider create(SysSsoProvider req) {
        if (req.getCode() == null || req.getCode().isBlank()) throw new BusinessException(ErrorCode.VALIDATION, "code 必填");
        if (mapper.selectCount(new QueryWrapper<SysSsoProvider>().eq("code", req.getCode())) > 0) {
            throw new BusinessException(ErrorCode.CONFLICT, "code 已存在");
        }
        if (req.getEnabled() == null) req.setEnabled(false);
        if (req.getConfigJson() == null) req.setConfigJson("{}");
        if (req.getBoundUsers() == null) req.setBoundUsers(0);
        req.setCreatedAt(OffsetDateTime.now());
        req.setUpdatedAt(OffsetDateTime.now());
        req.setOrgId(1L);
        mapper.insert(req);
        return req;
    }

    @Transactional
    public SysSsoProvider update(Long id, SysSsoProvider req) {
        SysSsoProvider cur = get(id);
        if (req.getName() != null) cur.setName(req.getName());
        if (req.getProviderType() != null) cur.setProviderType(req.getProviderType());
        if (req.getEnabled() != null) cur.setEnabled(req.getEnabled());
        if (req.getDomain() != null) cur.setDomain(req.getDomain());
        if (req.getConfigJson() != null) cur.setConfigJson(req.getConfigJson());
        cur.setUpdatedAt(OffsetDateTime.now());
        mapper.updateById(cur);
        return cur;
    }

    @Transactional
    public void delete(Long id) {
        SysSsoProvider cur = get(id);
        cur.setDeletedAt(OffsetDateTime.now());
        mapper.updateById(cur);
    }

    /** 测试连接占位 */
    public Map<String, Object> testConnection(Long id) {
        SysSsoProvider cur = get(id);
        // B8 真接协议；B6 仅校验配置非空
        boolean ok = cur.getDomain() != null && !cur.getDomain().isBlank();
        return Map.of(
                "id", id,
                "code", cur.getCode(),
                "ok", ok,
                "message", ok ? "配置完整（未真正连接，B8 实现）" : "domain 未填"
        );
    }
}

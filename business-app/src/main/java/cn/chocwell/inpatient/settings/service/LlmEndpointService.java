package cn.chocwell.inpatient.settings.service;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.settings.entity.SysLlmEndpoint;
import cn.chocwell.inpatient.settings.mapper.SysLlmEndpointMapper;
import cn.chocwell.inpatient.settings.util.CryptoUtil;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
public class LlmEndpointService {
    private final SysLlmEndpointMapper mapper;
    private final CryptoUtil crypto;

    public LlmEndpointService(SysLlmEndpointMapper mapper, CryptoUtil crypto) {
        this.mapper = mapper;
        this.crypto = crypto;
    }

    public List<Map<String, Object>> list(Boolean embedding) {
        QueryWrapper<SysLlmEndpoint> q = new QueryWrapper<SysLlmEndpoint>().isNull("deleted_at").orderByDesc("is_default").orderByAsc("id");
        if (embedding != null) {
            q.eq("is_embedding", embedding);
        }
        List<Map<String, Object>> out = new ArrayList<>();
        for (SysLlmEndpoint e : mapper.selectList(q)) {
            out.add(toView(e));
        }
        return out;
    }

    public SysLlmEndpoint get(Long id) {
        SysLlmEndpoint e = mapper.selectById(id);
        if (e == null || e.getDeletedAt() != null) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "LLM endpoint 不存在");
        }
        return e;
    }

    @Transactional
    public SysLlmEndpoint create(SysLlmEndpoint req) {
        if (req.getCode() == null || req.getCode().isBlank()) throw new BusinessException(ErrorCode.VALIDATION, "code 必填");
        QueryWrapper<SysLlmEndpoint> q = new QueryWrapper<SysLlmEndpoint>().eq("code", req.getCode());
        if (mapper.selectCount(q) > 0) throw new BusinessException(ErrorCode.CONFLICT, "code 已存在");
        if (req.getStatus() == null) req.setStatus("active");
        if (req.getTimeoutSeconds() == null) req.setTimeoutSeconds(60);
        if (req.getIsDefault() == null) req.setIsDefault(false);
        if (req.getIsEmbedding() == null) req.setIsEmbedding(false);
        // encrypt api key
        if (req.getApiKeyEncrypted() != null && !req.getApiKeyEncrypted().isEmpty()) {
            req.setApiKeyEncrypted(crypto.encrypt(req.getApiKeyEncrypted()));
        }
        req.setOrgId(1L);
        req.setCreatedAt(OffsetDateTime.now());
        req.setUpdatedAt(OffsetDateTime.now());
        mapper.insert(req);
        if (Boolean.TRUE.equals(req.getIsDefault())) {
            setDefault(req.getId());
        }
        return req;
    }

    @Transactional
    public SysLlmEndpoint update(Long id, SysLlmEndpoint req) {
        SysLlmEndpoint cur = get(id);
        if (req.getName() != null) cur.setName(req.getName());
        if (req.getProvider() != null) cur.setProvider(req.getProvider());
        if (req.getEndpoint() != null) cur.setEndpoint(req.getEndpoint());
        if (req.getModel() != null) cur.setModel(req.getModel());
        if (req.getContextLength() != null) cur.setContextLength(req.getContextLength());
        if (req.getGpuCount() != null) cur.setGpuCount(req.getGpuCount());
        if (req.getGpuType() != null) cur.setGpuType(req.getGpuType());
        if (req.getStatus() != null) cur.setStatus(req.getStatus());
        if (req.getRateLimitQpm() != null) cur.setRateLimitQpm(req.getRateLimitQpm());
        if (req.getTimeoutSeconds() != null) cur.setTimeoutSeconds(req.getTimeoutSeconds());
        if (req.getUnitPriceCentsPer1kIn() != null) cur.setUnitPriceCentsPer1kIn(req.getUnitPriceCentsPer1kIn());
        if (req.getUnitPriceCentsPer1kOut() != null) cur.setUnitPriceCentsPer1kOut(req.getUnitPriceCentsPer1kOut());
        if (req.getApiKeyEncrypted() != null && !req.getApiKeyEncrypted().isBlank() && !req.getApiKeyEncrypted().contains("****")) {
            cur.setApiKeyEncrypted(crypto.encrypt(req.getApiKeyEncrypted()));
        }
        cur.setUpdatedAt(OffsetDateTime.now());
        mapper.updateById(cur);
        return cur;
    }

    @Transactional
    public void delete(Long id) {
        SysLlmEndpoint cur = get(id);
        if (Boolean.TRUE.equals(cur.getIsDefault())) {
            throw new BusinessException(ErrorCode.BUSINESS, "默认 endpoint 不允许删除");
        }
        cur.setDeletedAt(OffsetDateTime.now());
        mapper.updateById(cur);
    }

    @Transactional
    public void setDefault(Long id) {
        SysLlmEndpoint cur = get(id);
        // 清掉同类的 is_default
        QueryWrapper<SysLlmEndpoint> q = new QueryWrapper<SysLlmEndpoint>()
                .isNull("deleted_at").eq("is_embedding", Boolean.TRUE.equals(cur.getIsEmbedding()));
        for (SysLlmEndpoint other : mapper.selectList(q)) {
            if (!other.getId().equals(id) && Boolean.TRUE.equals(other.getIsDefault())) {
                other.setIsDefault(false);
                mapper.updateById(other);
            }
        }
        cur.setIsDefault(true);
        cur.setUpdatedAt(OffsetDateTime.now());
        mapper.updateById(cur);
    }

    /** 健康检测占位：模拟 ping endpoint，写入 last_health_*。 */
    @Transactional
    public Map<String, Object> testEndpoint(Long id) {
        SysLlmEndpoint cur = get(id);
        // 占位逻辑：B7 真接 vLLM /v1/models，B6 假定 active=healthy
        String result = "active".equals(cur.getStatus()) ? "healthy" : "degraded";
        cur.setLastHealthAt(OffsetDateTime.now());
        cur.setLastHealthStatus(result);
        cur.setLastHealthMessage("ok (stub)");
        mapper.updateById(cur);
        return Map.of("id", id, "status", result, "checkedAt", cur.getLastHealthAt().toString());
    }

    public List<Map<String, Object>> testAll() {
        List<Map<String, Object>> out = new ArrayList<>();
        for (SysLlmEndpoint e : mapper.selectList(new QueryWrapper<SysLlmEndpoint>().isNull("deleted_at"))) {
            out.add(testEndpoint(e.getId()));
        }
        return out;
    }

    private Map<String, Object> toView(SysLlmEndpoint e) {
        Map<String, Object> m = new java.util.LinkedHashMap<>();
        m.put("id", e.getId());
        m.put("code", e.getCode());
        m.put("name", e.getName());
        m.put("provider", e.getProvider());
        m.put("endpoint", e.getEndpoint());
        m.put("model", e.getModel());
        m.put("contextLen", e.getContextLength());
        m.put("gpuCount", e.getGpuCount());
        m.put("gpuType", e.getGpuType());
        m.put("isDefault", Boolean.TRUE.equals(e.getIsDefault()));
        m.put("isEmbedding", Boolean.TRUE.equals(e.getIsEmbedding()));
        m.put("status", e.getStatus());
        m.put("apiKey", crypto.mask(e.getApiKeyEncrypted()));
        m.put("rateLimitQpm", e.getRateLimitQpm());
        m.put("timeoutSeconds", e.getTimeoutSeconds());
        m.put("unitPriceCentsPer1kIn", e.getUnitPriceCentsPer1kIn());
        m.put("unitPriceCentsPer1kOut", e.getUnitPriceCentsPer1kOut());
        m.put("healthCheckedAt", e.getLastHealthAt());
        m.put("healthStatus", e.getLastHealthStatus());
        // 占位：QPS / latency / TPS 等运行时数据，B7 接 Prometheus
        m.put("avgLatencyMs", 0);
        m.put("tps", 0);
        m.put("qps7d", 0);
        return m;
    }
}

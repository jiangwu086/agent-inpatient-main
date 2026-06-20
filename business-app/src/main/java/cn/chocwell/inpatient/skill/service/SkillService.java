package cn.chocwell.inpatient.skill.service;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.util.IdGenerator;
import cn.chocwell.inpatient.common.web.CurrentUser;
import cn.chocwell.inpatient.common.web.CurrentUserHolder;
import cn.chocwell.inpatient.skill.dto.SkillCreateRequest;
import cn.chocwell.inpatient.skill.dto.SkillDto;
import cn.chocwell.inpatient.skill.dto.SkillUpdateRequest;
import cn.chocwell.inpatient.skill.entity.Skill;
import cn.chocwell.inpatient.skill.entity.SkillSubscription;
import cn.chocwell.inpatient.skill.mapper.SkillMapper;
import cn.chocwell.inpatient.skill.mapper.SkillSubscriptionMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
public class SkillService {
    private final SkillMapper skillMapper;
    private final SkillSubscriptionMapper subMapper;
    private final IdGenerator idGen;
    private final cn.chocwell.inpatient.connector.runtime.CredentialVault vault;

    public SkillService(SkillMapper skillMapper, SkillSubscriptionMapper subMapper, IdGenerator idGen,
                        cn.chocwell.inpatient.connector.runtime.CredentialVault vault) {
        this.skillMapper = skillMapper;
        this.subMapper = subMapper;
        this.idGen = idGen;
        this.vault = vault;
    }

    public PageResult<SkillDto> page(long page, long size, String q, String category, String status) {
        Page<Map<String, Object>> p = new Page<>(page, Math.min(200L, size));
        var res = skillMapper.selectSkillPage(p, q, category, status);
        List<SkillDto> items = new ArrayList<>();
        for (Map<String, Object> row : res.getRecords()) items.add(rowToDto(row));
        return PageResult.of(items, res.getTotal(), res.getCurrent(), res.getSize());
    }

    public SkillDto detail(Long id) {
        Map<String, Object> row = skillMapper.selectSkillDetail(id);
        if (row == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        SkillDto d = rowToDto(row);
        CurrentUser u = CurrentUserHolder.get();
        if (u != null) {
            d.setIsSubscribed(subMapper.selectCount(
                    new QueryWrapper<SkillSubscription>().eq("skill_id", id).eq("user_id", u.getId())) > 0);
        }
        return d;
    }

    @Transactional
    public SkillDto create(SkillCreateRequest req) {
        QueryWrapper<Skill> qw = new QueryWrapper<Skill>().eq("code", req.getCode()).isNull("deleted_at");
        if (skillMapper.selectCount(qw) > 0) throw new BusinessException(ErrorCode.CONFLICT, "Skill 编码已存在");
        Skill s = new Skill();
        s.setId(idGen.nextId());
        s.setCode(req.getCode());
        s.setName(req.getName());
        s.setDescription(req.getDescription());
        s.setCategory(req.getCategory());
        s.setSkillType(req.getType());
        s.setInvocationMode(req.getInvocationMode());
        s.setEndpointUrl(req.getEndpointUrl());
        s.setStatus("active");
        s.setSource(req.getSource());
        s.setVersion(req.getVersion());
        s.setTimeoutMs(req.getTimeoutMs());
        s.setRetryCount(req.getRetryCount());
        s.setDocUrl(req.getDocUrl());
        s.setInputSchemaJson(req.getInputSchemaJson());
        s.setOutputSchemaJson(req.getOutputSchemaJson());
        s.setExampleJson(req.getExampleJson());
        s.setSyncedAt(OffsetDateTime.now());
        s.setAuthMethod(req.getAuthMethod() == null ? "none" : req.getAuthMethod());
        s.setAuthRef(vault.encrypt(req.getAuthRef()));   // 凭据加密入库
        s.setTimeoutSeconds(req.getTimeoutSeconds());
        skillMapper.insertSkill(s);
        return detail(s.getId());
    }

    @Transactional
    public SkillDto update(Long id, SkillUpdateRequest req) {
        if (skillMapper.selectById(id) == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        Skill s = new Skill();
        s.setId(id);
        s.setName(req.getName());
        s.setDescription(req.getDescription());
        s.setCategory(req.getCategory());
        s.setSkillType(req.getType());
        s.setInvocationMode(req.getInvocationMode());
        s.setEndpointUrl(req.getEndpointUrl());
        s.setStatus(req.getStatus());
        s.setSource(req.getSource());
        s.setVersion(req.getVersion());
        s.setTimeoutMs(req.getTimeoutMs());
        s.setRetryCount(req.getRetryCount());
        s.setDocUrl(req.getDocUrl());
        s.setInputSchemaJson(req.getInputSchemaJson());
        s.setOutputSchemaJson(req.getOutputSchemaJson());
        s.setExampleJson(req.getExampleJson());
        if (req.getAuthMethod() != null) s.setAuthMethod(req.getAuthMethod());
        if (req.getAuthRef() != null) s.setAuthRef(vault.encrypt(req.getAuthRef()));
        if (req.getTimeoutSeconds() != null) s.setTimeoutSeconds(req.getTimeoutSeconds());
        skillMapper.updateSkill(s);
        return detail(id);
    }

    @Transactional
    public void delete(Long id) {
        if (skillMapper.selectById(id) == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        skillMapper.deleteById(id);
    }

    @Transactional
    public void subscribe(Long skillId) {
        CurrentUser u = CurrentUserHolder.require();
        if (subMapper.selectCount(new QueryWrapper<SkillSubscription>().eq("skill_id", skillId).eq("user_id", u.getId())) > 0) return;
        SkillSubscription sub = new SkillSubscription();
        sub.setSkillId(skillId);
        sub.setUserId(u.getId());
        sub.setSubscribedAt(OffsetDateTime.now());
        sub.setOrgId(1L);
        subMapper.insert(sub);
    }

    @Transactional
    public void unsubscribe(Long skillId) {
        CurrentUser u = CurrentUserHolder.require();
        subMapper.delete(new QueryWrapper<SkillSubscription>().eq("skill_id", skillId).eq("user_id", u.getId()));
    }

    @Transactional
    public Map<String, Object> sync() {
        throw new BusinessException(ErrorCode.BUSINESS, "外部 Skill 系统同步尚未配置，不能返回模拟同步结果");
    }

    // ── OpenAPI / Swagger 批量导入 ──────────────────────────
    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(SkillService.class);
    private final com.fasterxml.jackson.databind.ObjectMapper om = new com.fasterxml.jackson.databind.ObjectMapper();

    /**
     * 预览：根据 spec URL 或者粘贴的 JSON 文本，解析 OpenAPI / Swagger 2，
     * 返回端点列表给前端选择。
     */
    public Map<String, Object> previewOpenApi(Map<String, Object> req) {
        String url = (String) req.get("specUrl");
        String body = (String) req.get("specJson");
        String codePrefix = (String) req.getOrDefault("codePrefix", "api");
        String specText = body;
        try {
            if (specText == null || specText.isBlank()) {
                if (url == null || url.isBlank()) {
                    throw new BusinessException(ErrorCode.VALIDATION, "请提供 specUrl 或 specJson");
                }
                specText = httpGet(url);
            }
        } catch (Exception e) {
            throw new BusinessException(ErrorCode.BUSINESS, "拉取 spec 失败：" + e.getMessage());
        }
        try {
            com.fasterxml.jackson.databind.JsonNode root = om.readTree(specText);
            List<Map<String, Object>> endpoints = parseOpenApi(root, codePrefix);
            Map<String, Object> out = new java.util.LinkedHashMap<>();
            out.put("title", root.path("info").path("title").asText("未命名 API"));
            out.put("version", root.path("info").path("version").asText("?"));
            // OpenAPI 3 用 servers[0].url；Swagger 2 用 host + basePath
            String baseUrl = "";
            if (root.has("servers") && root.path("servers").size() > 0) {
                baseUrl = root.path("servers").get(0).path("url").asText("");
            } else if (root.has("host")) {
                String scheme = root.path("schemes").size() > 0 ? root.path("schemes").get(0).asText("https") : "https";
                baseUrl = scheme + "://" + root.path("host").asText() + root.path("basePath").asText("");
            }
            out.put("baseUrl", baseUrl);
            out.put("endpoints", endpoints);
            return out;
        } catch (Exception e) {
            throw new BusinessException(ErrorCode.BUSINESS, "解析 OpenAPI/Swagger 失败：" + e.getMessage());
        }
    }

    /** 提交：从前端选好的 endpoints 数组批量插入 skill */
    @Transactional
    public Map<String, Object> saveOpenApi(Map<String, Object> req) {
        Object epObj = req.get("endpoints");
        if (!(epObj instanceof List<?> eps) || eps.isEmpty()) {
            throw new BusinessException(ErrorCode.VALIDATION, "endpoints 必填");
        }
        String baseUrl = (String) req.getOrDefault("baseUrl", "");
        var u = CurrentUserHolder.get();
        Long uid = u == null ? null : u.getId();
        int added = 0, skipped = 0;
        for (Object o : eps) {
            if (!(o instanceof Map)) continue;
            @SuppressWarnings("unchecked")
            Map<String, Object> m = (Map<String, Object>) o;
            String code = String.valueOf(m.get("code"));
            String name = String.valueOf(m.getOrDefault("name", code));
            String method = String.valueOf(m.getOrDefault("method", "GET")).toUpperCase();
            String path   = String.valueOf(m.getOrDefault("path", ""));
            String summary = String.valueOf(m.getOrDefault("summary", ""));
            String endpointUrl = baseUrl + path;
            // 同 code 已存在则跳过（用 MyBatis-Plus 逻辑删除字段 deleted_at）
            QueryWrapper<Skill> qw = new QueryWrapper<>();
            qw.eq("code", code);
            if (skillMapper.selectCount(qw) > 0) { skipped++; continue; }
            Skill s = new Skill();
            s.setId(idGen.nextId());
            s.setCode(code);
            s.setName(name);
            s.setCategory("openapi");
            s.setSkillType("http");
            // 描述里同时记录 HTTP 方法，便于运行时查（Skill 实体目前没单独 method 列）
            s.setDescription("[" + method + "] " + path + (summary.isBlank() ? "" : " — " + summary));
            s.setStatus("active");
            s.setSource("openapi_import");
            s.setVersion("v1.0");
            s.setTimeoutMs(30000);
            s.setEndpointUrl(endpointUrl);
            s.setInvocationMode("sync");
            s.setOwnerUserId(uid);
            skillMapper.insert(s);
            added++;
        }
        Map<String, Object> out = new java.util.LinkedHashMap<>();
        out.put("added", added);
        out.put("skipped", skipped);
        out.put("total", eps.size());
        return out;
    }

    private List<Map<String, Object>> parseOpenApi(com.fasterxml.jackson.databind.JsonNode root, String codePrefix) {
        List<Map<String, Object>> out = new ArrayList<>();
        com.fasterxml.jackson.databind.JsonNode paths = root.path("paths");
        if (!paths.isObject()) return out;
        var it = paths.fields();
        while (it.hasNext()) {
            var entry = it.next();
            String pathStr = entry.getKey();
            com.fasterxml.jackson.databind.JsonNode pathObj = entry.getValue();
            for (String method : List.of("get", "post", "put", "delete", "patch")) {
                if (!pathObj.has(method)) continue;
                com.fasterxml.jackson.databind.JsonNode op = pathObj.path(method);
                String summary = op.path("summary").asText(
                                  op.path("operationId").asText(""));
                String tag = op.path("tags").size() > 0 ? op.path("tags").get(0).asText("") : "";
                String code = codePrefix + "-" + method + "-" + pathStr.replaceAll("[^a-zA-Z0-9]+", "-").replaceAll("^-+|-+$", "").toLowerCase();
                if (code.length() > 60) code = code.substring(0, 60);
                Map<String, Object> ep = new java.util.LinkedHashMap<>();
                ep.put("code", code);
                ep.put("name", summary.isBlank() ? pathStr : summary);
                ep.put("method", method.toUpperCase());
                ep.put("path", pathStr);
                ep.put("summary", summary);
                ep.put("tag", tag);
                ep.put("operationId", op.path("operationId").asText(""));
                out.add(ep);
            }
        }
        return out;
    }

    private String httpGet(String url) throws Exception {
        java.net.http.HttpClient client = java.net.http.HttpClient.newBuilder()
            .connectTimeout(java.time.Duration.ofSeconds(10)).build();
        java.net.http.HttpRequest req = java.net.http.HttpRequest.newBuilder()
            .uri(java.net.URI.create(url))
            .timeout(java.time.Duration.ofSeconds(30))
            .header("Accept", "application/json")
            .GET().build();
        var resp = client.send(req, java.net.http.HttpResponse.BodyHandlers.ofString());
        if (resp.statusCode() >= 400) throw new RuntimeException("HTTP " + resp.statusCode());
        return resp.body();
    }

    // ----- helpers -----

    private SkillDto rowToDto(Map<String, Object> row) {
        SkillDto d = new SkillDto();
        Object id = row.get("id"); if (id instanceof Number n) d.setId(n.longValue());
        d.setCode((String) row.get("code"));
        d.setName((String) row.get("name"));
        d.setCategory((String) row.get("category"));
        d.setType((String) row.get("skillType"));
        d.setDescription((String) row.get("description"));
        d.setStatus((String) row.get("status"));
        d.setSource((String) row.get("source"));
        d.setVersion((String) row.get("version"));
        d.setInvocationMode((String) row.get("invocationMode"));
        d.setEndpointUrl((String) row.get("endpointUrl"));
        d.setAuthMethod((String) row.get("authMethod"));
        Object tm = row.get("timeoutMs"); if (tm instanceof Number n) d.setTimeoutMs(n.intValue());
        Object ts = row.get("timeoutSeconds"); if (ts instanceof Number n) d.setTimeoutSeconds(n.intValue());
        Object rc = row.get("retryCount"); if (rc instanceof Number n) d.setRetryCount(n.intValue());
        d.setInputSchema((String) row.get("inputSchemaJson"));
        d.setOutputSchema((String) row.get("outputSchemaJson"));
        d.setExample((String) row.get("exampleJson"));
        d.setDocUrl((String) row.get("docUrl"));
        d.setSyncedAt(asOdt(row.get("syncedAt")));
        if (d.getSyncedAt() == null) d.setSyncedAt(asOdt(row.get("lastSyncedAt")));
        return d;
    }

    private static OffsetDateTime asOdt(Object v) {
        if (v == null) return null;
        if (v instanceof OffsetDateTime o) return o;
        if (v instanceof java.sql.Timestamp t) return t.toInstant().atOffset(java.time.ZoneOffset.UTC);
        if (v instanceof java.util.Date d) return d.toInstant().atOffset(java.time.ZoneOffset.UTC);
        return null;
    }
}

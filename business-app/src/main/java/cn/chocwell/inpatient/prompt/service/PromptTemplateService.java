package cn.chocwell.inpatient.prompt.service;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.util.IdGenerator;
import cn.chocwell.inpatient.common.web.CurrentUser;
import cn.chocwell.inpatient.common.web.CurrentUserHolder;
import cn.chocwell.inpatient.prompt.dto.*;
import cn.chocwell.inpatient.prompt.entity.PromptTemplate;
import cn.chocwell.inpatient.prompt.entity.PromptVersion;
import cn.chocwell.inpatient.prompt.mapper.PromptTemplateMapper;
import cn.chocwell.inpatient.prompt.mapper.PromptVersionMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
public class PromptTemplateService {
    private final PromptTemplateMapper templateMapper;
    private final PromptVersionMapper versionMapper;
    private final IdGenerator idGen;
    private final ObjectMapper om = new ObjectMapper();

    public PromptTemplateService(PromptTemplateMapper templateMapper,
                                 PromptVersionMapper versionMapper,
                                 IdGenerator idGen) {
        this.templateMapper = templateMapper;
        this.versionMapper = versionMapper;
        this.idGen = idGen;
    }

    public PageResult<PromptTemplateDto> page(long page, long size, String q, String category) {
        Page<Map<String, Object>> p = new Page<>(page, Math.min(200L, size));
        var res = templateMapper.selectTemplatePage(p, q, category);
        List<PromptTemplateDto> items = new ArrayList<>();
        for (Map<String, Object> row : res.getRecords()) {
            PromptTemplateDto item = rowToDto(row);
            item.setVersions(loadVersions(item.getId()));
            item.setUsedByAgents(new ArrayList<>(templateMapper.selectUsedByAgents(item.getId())));
            items.add(item);
        }
        return PageResult.of(items, res.getTotal(), res.getCurrent(), res.getSize());
    }

    public PromptTemplateDetailDto detail(Long id) {
        Map<String, Object> row = templateMapper.selectTemplateDetail(id);
        if (row == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        PromptTemplateDetailDto d = new PromptTemplateDetailDto();
        copy(rowToDto(row), d);
        d.setVersions(loadVersions(id));
        d.setUsedByAgents(new ArrayList<>(templateMapper.selectUsedByAgents(id)));
        return d;
    }

    @Transactional
    public PromptTemplateDetailDto create(PromptTemplateCreateRequest req) {
        QueryWrapper<PromptTemplate> qw = new QueryWrapper<PromptTemplate>().eq("code", req.getCode()).isNull("deleted_at");
        if (templateMapper.selectCount(qw) > 0) throw new BusinessException(ErrorCode.CONFLICT, "Prompt 模板编码已存在");
        PromptTemplate t = new PromptTemplate();
        t.setId(idGen.nextId());
        t.setTenantId(1L);
        t.setCode(req.getCode());
        t.setName(req.getName());
        t.setCategory(req.getCategory());
        t.setDescription(req.getDescription());
        t.setOwnerUserId(req.getOwnerUserId());
        CurrentUser u = CurrentUserHolder.get();
        t.setCreatedBy(u == null ? null : u.getId());
        if (u != null) t.setOwnerName(u.getDisplayName());
        templateMapper.insert(t);
        return detail(t.getId());
    }

    @Transactional
    public PromptTemplateDetailDto update(Long id, PromptTemplateUpdateRequest req) {
        PromptTemplate t = templateMapper.selectById(id);
        if (t == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        if (req.getName() != null) t.setName(req.getName());
        if (req.getCategory() != null) t.setCategory(req.getCategory());
        if (req.getDescription() != null) t.setDescription(req.getDescription());
        if (req.getOwnerUserId() != null) t.setOwnerUserId(req.getOwnerUserId());
        templateMapper.updateById(t);
        return detail(id);
    }

    @Transactional
    public void delete(Long id) {
        if (templateMapper.selectById(id) == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        templateMapper.deleteById(id);
    }

    public List<PromptVersionDto> versions(Long templateId) { return loadVersions(templateId); }

    @Transactional
    public PromptVersionDto createVersion(Long templateId, PromptVersionCreateRequest req) {
        if (templateMapper.selectById(templateId) == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        Integer max = versionMapper.selectMaxVersion(templateId);
        int next = (max == null ? 0 : max) + 1;
        PromptVersion v = new PromptVersion();
        v.setId(idGen.nextId());
        v.setTemplateId(templateId);
        v.setVersion(next);
        v.setContent(req.getContent());
        v.setSystemPrompt(req.getSystemPrompt());
        v.setChangelog(req.getChangelog());
        v.setStatus("draft");
        v.setCanaryPct(0);
        try {
            v.setVariablesJson(om.writeValueAsString(req.getVariables() == null ? List.of() : req.getVariables()));
        } catch (Exception e) {
            v.setVariablesJson("[]");
        }
        CurrentUser u = CurrentUserHolder.get();
        v.setCreatedBy(u == null ? null : u.getId());
        versionMapper.insertVersion(v);
        return findVersionDto(templateId, next);
    }

    @Transactional
    public void publish(Long templateId, Integer ver) {
        Long vid = findVersionId(templateId, ver);
        versionMapper.updateStatus(vid, "active");
        PromptTemplate t = templateMapper.selectById(templateId);
        t.setCurrentVersionId(vid);
        templateMapper.updateById(t);
    }

    @Transactional
    public void canary(Long templateId, Integer ver, Integer pct) {
        Long vid = findVersionId(templateId, ver);
        int p = pct == null ? 10 : Math.max(0, Math.min(100, pct));
        versionMapper.updateCanaryPct(vid, p);
        versionMapper.updateStatus(vid, "canary");
    }

    @Transactional
    public void rollback(Long templateId, Integer ver) {
        Long vid = findVersionId(templateId, ver);
        PromptTemplate t = templateMapper.selectById(templateId);
        if (t == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        t.setCurrentVersionId(vid);
        versionMapper.updateStatus(vid, "active");
        templateMapper.updateById(t);
    }

    @Transactional
    public PromptVersionDto duplicate(Long templateId, Integer ver) {
        Long vid = findVersionId(templateId, ver);
        PromptVersion src = versionMapper.selectById(vid);
        if (src == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        Integer max = versionMapper.selectMaxVersion(templateId);
        int next = (max == null ? 0 : max) + 1;
        PromptVersion v = new PromptVersion();
        v.setId(idGen.nextId());
        v.setTemplateId(templateId);
        v.setVersion(next);
        v.setContent(src.getContent());
        v.setSystemPrompt(src.getSystemPrompt());
        v.setChangelog("复制自 v" + ver);
        v.setStatus("draft");
        v.setCanaryPct(0);
        // copy variables_json via re-select raw map
        var rows = versionMapper.selectByTemplate(templateId);
        rows.stream()
                .filter(m -> ver.equals(((Number) m.get("version")).intValue()))
                .findFirst()
                .ifPresent(m -> v.setVariablesJson((String) m.get("variablesJson")));
        if (v.getVariablesJson() == null) v.setVariablesJson("[]");
        CurrentUser u = CurrentUserHolder.get();
        v.setCreatedBy(u == null ? null : u.getId());
        versionMapper.insertVersion(v);
        return findVersionDto(templateId, next);
    }

    // ----- helpers -----

    private Long findVersionId(Long templateId, Integer ver) {
        return versionMapper.selectByTemplate(templateId).stream()
                .filter(m -> ver.equals(((Number) m.get("version")).intValue()))
                .findFirst()
                .map(m -> ((Number) m.get("id")).longValue())
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "版本不存在"));
    }

    private PromptVersionDto findVersionDto(Long templateId, Integer ver) {
        return versionMapper.selectByTemplate(templateId).stream()
                .filter(m -> ver.equals(((Number) m.get("version")).intValue()))
                .findFirst().map(this::versionRowToDto)
                .orElseThrow(() -> new BusinessException(ErrorCode.SYSTEM));
    }

    private List<PromptVersionDto> loadVersions(Long templateId) {
        List<PromptVersionDto> list = new ArrayList<>();
        for (Map<String, Object> row : versionMapper.selectByTemplate(templateId)) {
            list.add(versionRowToDto(row));
        }
        return list;
    }

    @SuppressWarnings("unchecked")
    private PromptVersionDto versionRowToDto(Map<String, Object> row) {
        PromptVersionDto d = new PromptVersionDto();
        Object id = row.get("id"); if (id instanceof Number n) d.setId(n.longValue());
        Object v = row.get("version"); if (v instanceof Number n) d.setVersion(n.intValue());
        d.setContent((String) row.get("content"));
        d.setSystemPrompt((String) row.get("systemPrompt"));
        d.setChangelog((String) row.get("changelog"));
        d.setCreatedAt(asOffsetDateTime(row.get("createdAt")));
        Object cb = row.get("createdBy"); if (cb != null) d.setCreatedBy(String.valueOf(cb));
        d.setStatus((String) row.get("status"));
        Object cp = row.get("canaryPct"); if (cp instanceof Number n) d.setCanaryPct(n.intValue());
        String vj = (String) row.get("variablesJson");
        if (vj != null && !vj.isEmpty()) {
            try {
                d.setVariables(om.readValue(vj, List.class));
            } catch (Exception ignored) {
                d.setVariables(List.of());
            }
        }
        return d;
    }

    private PromptTemplateDto rowToDto(Map<String, Object> row) {
        PromptTemplateDto d = new PromptTemplateDto();
        Object id = row.get("id"); if (id instanceof Number n) d.setId(n.longValue());
        d.setCode((String) row.get("code"));
        d.setName((String) row.get("name"));
        d.setCategory((String) row.get("category"));
        d.setDescription((String) row.get("description"));
        Object cv = row.get("currentVersion"); if (cv instanceof Number n) d.setCurrentVersion(n.intValue());
        d.setOwnerName((String) row.get("ownerName"));
        d.setLastModifiedAt(asOffsetDateTime(row.get("lastModifiedAt")));
        return d;
    }

    private OffsetDateTime asOffsetDateTime(Object value) {
        if (value instanceof OffsetDateTime o) return o;
        if (value instanceof Timestamp ts) return ts.toInstant().atOffset(ZoneOffset.UTC);
        if (value instanceof java.util.Date d) return d.toInstant().atOffset(ZoneOffset.UTC);
        return null;
    }

    private static void copy(PromptTemplateDto src, PromptTemplateDetailDto dst) {
        dst.setId(src.getId()); dst.setCode(src.getCode()); dst.setName(src.getName());
        dst.setCategory(src.getCategory()); dst.setDescription(src.getDescription());
        dst.setCurrentVersion(src.getCurrentVersion()); dst.setOwnerName(src.getOwnerName());
        dst.setLastModifiedAt(src.getLastModifiedAt());
        dst.setVersions(src.getVersions());
        dst.setUsedByAgents(src.getUsedByAgents());
    }
}

package cn.chocwell.inpatient.connector.service;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.util.IdGenerator;
import cn.chocwell.inpatient.common.web.CurrentUser;
import cn.chocwell.inpatient.common.web.CurrentUserHolder;
import cn.chocwell.inpatient.connector.dto.*;
import cn.chocwell.inpatient.connector.entity.ConnectorMapping;
import cn.chocwell.inpatient.connector.entity.ConnectorMappingField;
import cn.chocwell.inpatient.connector.entity.ConnectorMappingVersion;
import cn.chocwell.inpatient.connector.mapper.ConnectorMappingFieldMapper;
import cn.chocwell.inpatient.connector.mapper.ConnectorMappingMapper;
import cn.chocwell.inpatient.connector.mapper.ConnectorMappingVersionMapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.*;

@Service
public class MappingService {
    private final ConnectorMappingMapper mappingMapper;
    private final ConnectorMappingFieldMapper fieldMapper;
    private final ConnectorMappingVersionMapper versionMapper;
    private final IdGenerator idGen;
    private final ObjectMapper om;

    public MappingService(ConnectorMappingMapper mappingMapper,
                          ConnectorMappingFieldMapper fieldMapper,
                          ConnectorMappingVersionMapper versionMapper,
                          IdGenerator idGen,
                          ObjectMapper om) {
        this.mappingMapper = mappingMapper;
        this.fieldMapper = fieldMapper;
        this.versionMapper = versionMapper;
        this.idGen = idGen;
        this.om = om;
    }

    public PageResult<MappingRuleDto> page(long page, long size, String q, Long connectorId,
                                           String targetResource, String status) {
        Page<Map<String, Object>> p = new Page<>(page, Math.min(200, size));
        var res = mappingMapper.selectMappingPage(p, q, connectorId, targetResource, status);
        List<MappingRuleDto> items = new ArrayList<>();
        for (Map<String, Object> row : res.getRecords()) {
            MappingRuleDto d = rowToDto(row);
            // 统计字段
            List<ConnectorMappingField> fs = fieldMapper.selectByMapping(d.getId());
            fillCounts(d, fs);
            items.add(d);
        }
        return PageResult.of(items, res.getTotal(), res.getCurrent(), res.getSize());
    }

    public MappingRuleDetailDto detail(Long id) {
        Map<String, Object> row = mappingMapper.selectMappingDetail(id);
        if (row == null) throw new BusinessException(ErrorCode.NOT_FOUND, "Mapping 不存在");
        MappingRuleDetailDto d = new MappingRuleDetailDto();
        copyToDto(d, row);
        List<ConnectorMappingField> fs = fieldMapper.selectByMapping(id);
        fillCounts(d, fs);
        d.setFields(fs.stream().map(this::entityToDto).toList());
        // versions
        List<Map<String, Object>> versions = versionMapper.selectVersionsByMapping(id);
        d.setVersionHistory(versions.stream().map(this::versionRowToDto).toList());
        return d;
    }

    @Transactional
    public MappingRuleDetailDto create(MappingCreateRequest req) {
        ConnectorMapping m = new ConnectorMapping();
        m.setId(idGen.nextId());
        m.setSourceId(req.getConnectorId());
        m.setTargetResource(req.getTargetResource());
        m.setVersion(1);
        m.setCurrentVersion("v1");
        m.setCode(req.getCode());
        m.setDescription(req.getDescription());
        m.setStatus(req.getStatus() == null ? "draft" : req.getStatus());
        m.setMappingYaml("# auto-generated");
        m.setFieldCoveragePct(BigDecimal.ZERO);
        mappingMapper.insert(m);

        // 插入字段
        insertFields(m.getId(), req.getFields());
        // 初版本
        snapshotVersion(m.getId(), "v1", req.getChangelog() == null ? "初始版本" : req.getChangelog(),
                req.getFields(), null, "draft");

        return detail(m.getId());
    }

    @Transactional
    public MappingRuleDetailDto update(Long id, MappingUpdateRequest req) {
        ConnectorMapping m = mappingMapper.selectById(id);
        if (m == null) throw new BusinessException(ErrorCode.NOT_FOUND, "Mapping 不存在");
        if (req.getCode() != null) m.setCode(req.getCode());
        if (req.getDescription() != null) m.setDescription(req.getDescription());
        if (req.getStatus() != null) m.setStatus(req.getStatus());

        boolean fieldsChanged = req.getFields() != null;

        if (fieldsChanged) {
            // 读旧 fields → diff → 整体替换 → 新版本快照
            List<ConnectorMappingField> oldFields = fieldMapper.selectByMapping(id);
            String diffJson = MappingDiffUtil.diff(oldFields, req.getFields(), om);
            String newVersion = nextVersion(m.getCurrentVersion());
            // 替换字段
            fieldMapper.deleteByMapping(id);
            insertFields(id, req.getFields());
            // 写入版本
            snapshotVersion(id, newVersion,
                    req.getChangelog() == null ? "更新字段映射" : req.getChangelog(),
                    req.getFields(), diffJson, "draft");
            m.setCurrentVersion(newVersion);
            // 不动 m.version（由 @Version 乐观锁自管理）
        }

        mappingMapper.updateById(m);
        return detail(id);
    }

    @Transactional
    public void delete(Long id) {
        if (mappingMapper.selectById(id) == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        fieldMapper.deleteByMapping(id);
        mappingMapper.deleteById(id);
    }

    public List<MappingVersionDto> versions(Long id) {
        return versionMapper.selectVersionsByMapping(id).stream().map(this::versionRowToDto).toList();
    }

    public MappingTestResponse test(Long id, MappingTestRequest req) {
        long t0 = System.currentTimeMillis();
        ConnectorMapping m = mappingMapper.selectById(id);
        if (m == null) throw new BusinessException(ErrorCode.NOT_FOUND, "Mapping 不存在");
        List<ConnectorMappingField> fs = fieldMapper.selectByMapping(id);

        MappingTestResponse resp = new MappingTestResponse();
        ObjectNode output = om.createObjectNode();
        List<String> warnings = new ArrayList<>();
        List<String> errors = new ArrayList<>();
        int mapped = 0, missingRequired = 0;
        JsonNode input = req == null ? null : req.getInput();
        for (ConnectorMappingField f : fs) {
            JsonNode v = pickByPath(input, f.getSourceField());
            if (v != null && !v.isNull()) {
                output.set(f.getTargetField(), v);
                mapped++;
            } else if (f.getDefaultValue() != null) {
                output.put(f.getTargetField(), f.getDefaultValue());
                mapped++;
            } else if (Boolean.TRUE.equals(f.getRequired())) {
                missingRequired++;
                errors.add("missing required: " + f.getTargetField());
            } else {
                warnings.add("empty: " + f.getTargetField());
            }
        }
        resp.setOk(errors.isEmpty());
        resp.setOutput(output);
        resp.setTotalFields(fs.size());
        resp.setMappedFields(mapped);
        resp.setMissingRequired(missingRequired);
        resp.setWarnings(warnings);
        resp.setErrors(errors);
        resp.setDurationMs(System.currentTimeMillis() - t0);
        // 触发最近测试时间更新
        m.setLastTestedAt(OffsetDateTime.now());
        mappingMapper.updateById(m);
        return resp;
    }

    @Transactional
    public void publishVersion(Long mappingId, String version) {
        Map<String, Object> v = versionMapper.selectByMappingAndVersion(mappingId, version);
        if (v == null) throw new BusinessException(ErrorCode.NOT_FOUND, "版本不存在");
        // 将该版本置 active，其它历史版本 archived，并把 mapping.current_version 更新
        Long vid = ((Number) v.get("id")).longValue();
        // archive 其它
        List<Map<String, Object>> all = versionMapper.selectVersionsByMapping(mappingId);
        for (Map<String, Object> row : all) {
            Long rid = ((Number) row.get("id")).longValue();
            versionMapper.updateStatus(rid, rid.equals(vid) ? "active" : "archived");
        }
        ConnectorMapping m = mappingMapper.selectById(mappingId);
        if (m != null) {
            m.setCurrentVersion(version);
            m.setStatus("active");
            mappingMapper.updateById(m);
        }
    }

    @Transactional
    public void rollbackToVersion(Long mappingId, String version) {
        Map<String, Object> v = versionMapper.selectByMappingAndVersion(mappingId, version);
        if (v == null) throw new BusinessException(ErrorCode.NOT_FOUND, "版本不存在");
        String snapshot = (String) v.get("fieldsSnapshot");
        if (snapshot == null || snapshot.isBlank()) {
            throw new BusinessException(ErrorCode.BUSINESS, "版本无字段快照");
        }
        // 回滚：替换 fields 为该版本快照
        try {
            JsonNode arr = om.readTree(snapshot);
            fieldMapper.deleteByMapping(mappingId);
            int order = 0;
            for (JsonNode n : arr) {
                ConnectorMappingField f = new ConnectorMappingField();
                f.setId(idGen.nextId());
                f.setMappingId(mappingId);
                f.setSourceField(textOrNull(n.get("sourceField")));
                f.setSourceType(textOrNull(n.get("sourceType")));
                f.setTargetField(textOrNull(n.get("targetField")));
                f.setTargetType(textOrNull(n.get("targetType")));
                f.setRuleType(textOrNull(n.get("type")));
                f.setTransformation(textOrNull(n.get("transformation")));
                f.setDefaultValue(textOrNull(n.get("defaultValue")));
                if (n.has("required")) f.setRequired(n.get("required").asBoolean(false));
                f.setNote(textOrNull(n.get("note")));
                f.setSortOrder(order++);
                f.setOrgId(1L);
                fieldMapper.insert(f);
            }
        } catch (Exception e) {
            throw new BusinessException(ErrorCode.BUSINESS, "回滚解析失败: " + e.getMessage());
        }
        ConnectorMapping m = mappingMapper.selectById(mappingId);
        if (m != null) {
            String rollbackVersion = nextVersion(m.getCurrentVersion());
            // 创建一个新版本记录指向回滚
            ConnectorMappingVersion nv = new ConnectorMappingVersion();
            nv.setMappingId(mappingId);
            nv.setVersion(rollbackVersion);
            nv.setChangelog("rollback to " + version);
            nv.setStatus("draft");
            nv.setFieldsSnapshot(snapshot);
            nv.setFieldDiffJson(null);
            nv.setCreatedAt(OffsetDateTime.now());
            CurrentUser cu = CurrentUserHolder.get();
            if (cu != null) nv.setCreatedBy(cu.getId());
            nv.setOrgId(1L);
            versionMapper.insertVersion(nv);
            m.setCurrentVersion(rollbackVersion);
            mappingMapper.updateById(m);
        }
    }

    // ---------- helpers ----------

    private void insertFields(Long mappingId, List<MappingFieldRuleDto> fields) {
        if (fields == null) return;
        int order = 0;
        for (MappingFieldRuleDto f : fields) {
            ConnectorMappingField e = new ConnectorMappingField();
            e.setId(idGen.nextId());
            e.setMappingId(mappingId);
            e.setSourceField(f.getSourceField());
            e.setSourceType(f.getSourceType());
            e.setTargetField(f.getTargetField());
            e.setTargetType(f.getTargetType());
            e.setRuleType(f.getType());
            e.setTransformation(f.getTransformation());
            e.setDefaultValue(f.getDefaultValue());
            e.setRequired(Boolean.TRUE.equals(f.getRequired()));
            if (f.getCoverage() != null) e.setCoverage(BigDecimal.valueOf(f.getCoverage()));
            e.setSample(f.getSample());
            e.setNote(f.getNote());
            e.setSortOrder(order++);
            e.setOrgId(1L);
            fieldMapper.insert(e);
        }
    }

    private void snapshotVersion(Long mappingId, String version, String changelog,
                                 List<MappingFieldRuleDto> fields, String diffJson, String status) {
        ConnectorMappingVersion v = new ConnectorMappingVersion();
        v.setMappingId(mappingId);
        v.setVersion(version);
        v.setChangelog(changelog);
        v.setStatus(status);
        v.setFieldsSnapshot(MappingDiffUtil.snapshotJson(fields, om));
        v.setFieldDiffJson(diffJson);
        v.setCreatedAt(OffsetDateTime.now());
        CurrentUser cu = CurrentUserHolder.get();
        if (cu != null) v.setCreatedBy(cu.getId());
        v.setOrgId(1L);
        versionMapper.insertVersion(v);
    }

    private String nextVersion(String current) {
        if (current == null || current.isBlank()) return "v1";
        try {
            String n = current.startsWith("v") ? current.substring(1) : current;
            int parsed = Integer.parseInt(n);
            return "v" + (parsed + 1);
        } catch (NumberFormatException e) {
            return current + ".1";
        }
    }

    private MappingFieldRuleDto entityToDto(ConnectorMappingField e) {
        MappingFieldRuleDto d = new MappingFieldRuleDto();
        d.setId(e.getId() == null ? null : String.valueOf(e.getId()));
        d.setSourceField(e.getSourceField());
        d.setSourceType(e.getSourceType());
        d.setTargetField(e.getTargetField());
        d.setTargetType(e.getTargetType());
        d.setRequired(Boolean.TRUE.equals(e.getRequired()));
        d.setType(e.getRuleType());
        d.setTransformation(e.getTransformation());
        d.setDefaultValue(e.getDefaultValue());
        if (e.getCoverage() != null) d.setCoverage(e.getCoverage().doubleValue());
        d.setSample(e.getSample());
        d.setNote(e.getNote());
        return d;
    }

    private MappingRuleDto rowToDto(Map<String, Object> row) {
        MappingRuleDto d = new MappingRuleDto();
        copyToDto(d, row);
        return d;
    }

    private void copyToDto(MappingRuleDto d, Map<String, Object> row) {
        d.setId(((Number) row.get("id")).longValue());
        d.setCode((String) row.get("code"));
        Object sid = row.get("sourceId");
        if (sid != null) d.setConnectorId(((Number) sid).longValue());
        d.setConnectorName((String) row.get("connectorName"));
        d.setResourceType((String) row.get("targetResource"));
        d.setResourceLabel((String) row.get("targetResource"));
        Object ver = row.get("version");
        if (ver != null) d.setVersion(((Number) ver).intValue());
        d.setCurrentVersion((String) row.get("currentVersion"));
        d.setStatus((String) row.get("status"));
        Object cov = row.get("fieldCoveragePct");
        if (cov instanceof Number) d.setCoverage(((Number) cov).doubleValue());
        Object la = row.get("lastTestedAt");
        if (la instanceof OffsetDateTime) d.setLastModifiedAt((OffsetDateTime) la);
        Object ca = row.get("createdAt");
        if (ca instanceof OffsetDateTime) d.setCreatedAt((OffsetDateTime) ca);
        d.setDescription((String) row.get("description"));
    }

    private MappingVersionDto versionRowToDto(Map<String, Object> row) {
        MappingVersionDto d = new MappingVersionDto();
        d.setId(((Number) row.get("id")).longValue());
        d.setVersion((String) row.get("version"));
        d.setChangelog((String) row.get("changelog"));
        d.setStatus((String) row.get("status"));
        Object ca = row.get("createdAt");
        if (ca instanceof OffsetDateTime) d.setCreatedAt((OffsetDateTime) ca);
        Object cb = row.get("createdBy");
        if (cb != null) d.setCreatedBy(String.valueOf(cb));
        d.setFieldDiff(MappingDiffUtil.summary((String) row.get("fieldDiffJson"), om));
        return d;
    }

    private void fillCounts(MappingRuleDto d, List<ConnectorMappingField> fs) {
        d.setFieldCount(fs.size());
        int llm = 0, dict = 0, expr = 0, direct = 0, mapped = 0;
        for (ConnectorMappingField f : fs) {
            String t = f.getRuleType();
            if ("llm_extract".equals(t)) llm++;
            else if ("dictionary".equals(t)) dict++;
            else if ("expression".equals(t) || "value_map".equals(t)) expr++;
            else if ("direct".equals(t) || "constant".equals(t)) direct++;
            if (f.getCoverage() != null) mapped++;
        }
        d.setLlmFieldCount(llm);
        d.setDictFieldCount(dict);
        d.setExprFieldCount(expr);
        d.setDirectFieldCount(direct);
        if (d.getCoverage() == null && !fs.isEmpty()) {
            double sum = 0; int cnt = 0;
            for (ConnectorMappingField f : fs) {
                if (f.getCoverage() != null) { sum += f.getCoverage().doubleValue(); cnt++; }
            }
            if (cnt > 0) d.setCoverage(sum / cnt);
        }
    }

    private JsonNode pickByPath(JsonNode root, String path) {
        if (root == null || path == null) return null;
        JsonNode cur = root;
        for (String seg : path.split("\\.")) {
            if (cur == null) return null;
            cur = cur.get(seg);
        }
        return cur;
    }

    private static String textOrNull(JsonNode n) {
        return n == null || n.isNull() ? null : n.asText();
    }
}

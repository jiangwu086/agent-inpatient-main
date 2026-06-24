package cn.chocwell.inpatient.connector.runtime;

import cn.chocwell.inpatient.connector.entity.ConnectorEndpoint;
import cn.chocwell.inpatient.connector.mapper.ConnectorEndpointMapper;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.*;

/**
 * Mapping 上线前的 dry-run：
 *   1. 拿到样本数据（用户上传 OR 从指定 endpoint 抓 1 次）
 *   2. 跑当前 mapping 全部规则
 *   3. 输出三类报告：
 *      a. 字段覆盖率：源字段引用 vs 实际存在；目标字段产出 vs CDR 期望
 *      b. schema diff：与目标 CDR 表的必填字段比对，列缺失字段
 *      c. 样本对比：原始 / 映射后并排，便于人工肉眼审
 *
 * 不写 CDR，不更新 endpoint.last_*。完全只读副本。
 */
@Service
public class MappingDryRun {
    private final ConnectorEndpointMapper endpointMapper;
    private final EndpointExecutor executor;
    private final MappingExecutor mapper;
    private final JdbcTemplate jdbc;
    private final ObjectMapper json = new ObjectMapper();

    // 目标 CDR 资源的必填字段（与 V4__cdr.sql 对齐）
    private static final Map<String, Set<String>> REQUIRED_FIELDS = Map.of(
        "patient",            Set.of("id", "name"),
        "encounter",          Set.of("patientSourceId", "class", "status"),
        "observation",        Set.of("patientSourceId", "code", "observedAt"),
        "medicationrequest",  Set.of("patientSourceId", "drugName", "status"),
        "medication_request", Set.of("patientSourceId", "drugName", "status")
    );

    public MappingDryRun(ConnectorEndpointMapper endpointMapper, EndpointExecutor executor,
                         MappingExecutor mapper, JdbcTemplate jdbc) {
        this.endpointMapper = endpointMapper;
        this.executor = executor;
        this.mapper = mapper;
        this.jdbc = jdbc;
    }

    public Result run(Long mappingId, Long endpointId, JsonNode inlineSamples) {
        Result out = new Result();
        out.mappingId = mappingId;

        // 1. 取样本
        JsonNode samples;
        if (inlineSamples != null && !inlineSamples.isNull()) {
            samples = inlineSamples;
            out.sampleSource = "inline";
        } else if (endpointId != null) {
            ConnectorEndpoint ep = endpointMapper.selectById(endpointId);
            if (ep == null) { out.error = "endpoint 不存在"; return out; }
            EndpointExecutor.ExecuteResult er = executor.execute(endpointId, true);
            if (!er.ok || er.rawSample == null) {
                out.error = "endpoint 拉取失败: " + er.error;
                return out;
            }
            try { samples = json.readTree(er.rawSample); }
            catch (Exception e) { out.error = "样本非 JSON: " + e.getMessage(); return out; }
            out.sampleSource = "endpoint#" + endpointId;
        } else {
            out.error = "需提供 endpointId 或 inline sample";
            return out;
        }

        // 2. 取 mapping 规则 + 目标 resource
        Map<String, Object> mp;
        try {
            mp = jdbc.queryForMap(
                "SELECT target_resource FROM connector_mapping WHERE id = ? AND deleted_at IS NULL", mappingId);
        } catch (Exception e) {
            out.error = "mapping 不存在"; return out;
        }
        String targetResource = String.valueOf(mp.get("target_resource")).toLowerCase();
        out.targetResource = targetResource;

        List<MappingExecutor.FieldRule> rules = jdbc.query(
            "SELECT source_field, target_field, rule_type, transformation, default_value " +
            "FROM connector_mapping_field WHERE mapping_id = ? ORDER BY sort_order",
            ps -> ps.setLong(1, mappingId),
            (rs, i) -> new MappingExecutor.FieldRule(
                rs.getString("source_field"), rs.getString("target_field"),
                rs.getString("rule_type"), rs.getString("transformation"), rs.getString("default_value")
            )
        );
        out.totalRules = rules.size();

        Set<String> referencedSource = new LinkedHashSet<>();
        Set<String> producedTarget = new LinkedHashSet<>();
        for (var r : rules) {
            if (r.sourceField() != null) referencedSource.add(r.sourceField());
            if (r.targetField() != null) producedTarget.add(r.targetField());
        }

        // 3. 遍历样本
        List<ObjectNode> mappedRows = new ArrayList<>();
        Set<String> presentSourceFields = new LinkedHashSet<>();
        int countOk = 0, countNullCritical = 0;
        Iterable<JsonNode> iter = samples.isArray() ? samples : List.of(samples);
        int sampleCount = 0;
        for (JsonNode row : iter) {
            sampleCount++;
            collectFieldPaths(row, "", presentSourceFields);
            ObjectNode m = mapper.apply(row, rules);
            if (sampleCount <= 5) mappedRows.add(m);

            // 必填检查
            Set<String> required = REQUIRED_FIELDS.getOrDefault(targetResource, Set.of());
            boolean rowOk = true;
            for (String f : required) {
                if (m.path(f).isMissingNode() || m.path(f).isNull() || (m.path(f).isTextual() && m.path(f).asText().isBlank())) {
                    rowOk = false; break;
                }
            }
            if (rowOk) countOk++; else countNullCritical++;
        }
        out.sampleCount = sampleCount;
        out.rowsPassingRequired = countOk;
        out.rowsFailingRequired = countNullCritical;

        Set<String> missingSource = new LinkedHashSet<>(referencedSource);
        missingSource.removeAll(presentSourceFields);
        out.missingSourceFields = new ArrayList<>(missingSource);
        out.referencedSourceFields = new ArrayList<>(referencedSource);
        out.presentSourceFields = new ArrayList<>(presentSourceFields);

        Set<String> requiredFor = REQUIRED_FIELDS.getOrDefault(targetResource, Set.of());
        Set<String> missingTarget = new LinkedHashSet<>(requiredFor);
        missingTarget.removeAll(producedTarget);
        out.missingTargetFields = new ArrayList<>(missingTarget);
        out.producedTargetFields = new ArrayList<>(producedTarget);
        out.requiredTargetFields = new ArrayList<>(requiredFor);

        // 4. 给出 verdict
        boolean canPublish = out.error == null
            && out.missingSourceFields.isEmpty()
            && out.missingTargetFields.isEmpty()
            && out.rowsFailingRequired == 0;
        out.canPublish = canPublish;

        out.mappedSampleHead = mappedRows.stream().map(JsonNode::toPrettyString).toList();
        return out;
    }

    private void collectFieldPaths(JsonNode node, String prefix, Set<String> out) {
        if (node == null || !node.isObject()) return;
        node.fieldNames().forEachRemaining(k -> {
            String p = prefix.isEmpty() ? k : (prefix + "." + k);
            out.add(p);
            JsonNode v = node.path(k);
            if (v.isObject()) collectFieldPaths(v, p, out);
        });
    }

    public static class Result {
        public Long mappingId;
        public String targetResource;
        public String sampleSource;
        public Integer totalRules;
        public Integer sampleCount;
        public Integer rowsPassingRequired;
        public Integer rowsFailingRequired;
        public List<String> referencedSourceFields = List.of();
        public List<String> presentSourceFields = List.of();
        public List<String> missingSourceFields = List.of();
        public List<String> requiredTargetFields = List.of();
        public List<String> producedTargetFields = List.of();
        public List<String> missingTargetFields = List.of();
        public List<String> mappedSampleHead = List.of();
        public boolean canPublish;
        public String error;
    }
}

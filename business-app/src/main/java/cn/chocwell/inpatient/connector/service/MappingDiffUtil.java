package cn.chocwell.inpatient.connector.service;

import cn.chocwell.inpatient.connector.dto.MappingFieldRuleDto;
import cn.chocwell.inpatient.connector.dto.MappingVersionDto;
import cn.chocwell.inpatient.connector.entity.ConnectorMappingField;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;

import java.util.*;

/**
 * Mapping 字段 diff 工具：按 (sourceField + targetField) 唯一 key 比对，
 * 生成 added / modified / removed 三组放入 diff_json。
 */
public final class MappingDiffUtil {
    private MappingDiffUtil() {}

    public static String key(String sourceField, String targetField) {
        return (sourceField == null ? "" : sourceField) + "::" + (targetField == null ? "" : targetField);
    }

    /**
     * @return diff JSON 字符串：{added:[...], modified:[...], removed:[...]}
     */
    public static String diff(List<ConnectorMappingField> oldFields,
                              List<MappingFieldRuleDto> newFields,
                              ObjectMapper om) {
        Map<String, ConnectorMappingField> oldMap = new LinkedHashMap<>();
        if (oldFields != null) {
            for (ConnectorMappingField f : oldFields) {
                oldMap.put(key(f.getSourceField(), f.getTargetField()), f);
            }
        }
        Map<String, MappingFieldRuleDto> newMap = new LinkedHashMap<>();
        if (newFields != null) {
            for (MappingFieldRuleDto f : newFields) {
                newMap.put(key(f.getSourceField(), f.getTargetField()), f);
            }
        }

        ArrayNode added = om.createArrayNode();
        ArrayNode modified = om.createArrayNode();
        ArrayNode removed = om.createArrayNode();

        for (Map.Entry<String, MappingFieldRuleDto> e : newMap.entrySet()) {
            if (!oldMap.containsKey(e.getKey())) {
                added.add(toJson(e.getValue(), om));
            } else {
                ConnectorMappingField old = oldMap.get(e.getKey());
                if (changed(old, e.getValue())) {
                    ObjectNode mod = om.createObjectNode();
                    mod.set("before", toJsonFromEntity(old, om));
                    mod.set("after", toJson(e.getValue(), om));
                    modified.add(mod);
                }
            }
        }
        for (Map.Entry<String, ConnectorMappingField> e : oldMap.entrySet()) {
            if (!newMap.containsKey(e.getKey())) {
                removed.add(toJsonFromEntity(e.getValue(), om));
            }
        }

        ObjectNode out = om.createObjectNode();
        out.set("added", added);
        out.set("modified", modified);
        out.set("removed", removed);
        return out.toString();
    }

    public static MappingVersionDto.FieldDiff summary(String diffJson, ObjectMapper om) {
        MappingVersionDto.FieldDiff d = new MappingVersionDto.FieldDiff();
        d.setAdded(0);
        d.setModified(0);
        d.setRemoved(0);
        if (diffJson == null || diffJson.isBlank()) return d;
        try {
            JsonNode n = om.readTree(diffJson);
            d.setAdded(arrSize(n.get("added")));
            d.setModified(arrSize(n.get("modified")));
            d.setRemoved(arrSize(n.get("removed")));
        } catch (Exception ignored) {
            // 返回零
        }
        return d;
    }

    private static int arrSize(JsonNode n) { return n == null || !n.isArray() ? 0 : n.size(); }

    private static boolean changed(ConnectorMappingField a, MappingFieldRuleDto b) {
        return !Objects.equals(a.getRuleType(), b.getType())
                || !Objects.equals(a.getTransformation(), b.getTransformation())
                || !Objects.equals(a.getDefaultValue(), b.getDefaultValue())
                || !Objects.equals(a.getSourceType(), b.getSourceType())
                || !Objects.equals(a.getTargetType(), b.getTargetType())
                || !Objects.equals(Boolean.TRUE.equals(a.getRequired()), Boolean.TRUE.equals(b.getRequired()))
                || !Objects.equals(a.getNote(), b.getNote());
    }

    private static ObjectNode toJson(MappingFieldRuleDto f, ObjectMapper om) {
        ObjectNode o = om.createObjectNode();
        o.put("sourceField", f.getSourceField());
        o.put("sourceType", f.getSourceType());
        o.put("targetField", f.getTargetField());
        o.put("targetType", f.getTargetType());
        o.put("type", f.getType());
        o.put("transformation", f.getTransformation());
        o.put("defaultValue", f.getDefaultValue());
        o.put("required", Boolean.TRUE.equals(f.getRequired()));
        o.put("note", f.getNote());
        return o;
    }

    private static ObjectNode toJsonFromEntity(ConnectorMappingField f, ObjectMapper om) {
        ObjectNode o = om.createObjectNode();
        o.put("sourceField", f.getSourceField());
        o.put("sourceType", f.getSourceType());
        o.put("targetField", f.getTargetField());
        o.put("targetType", f.getTargetType());
        o.put("type", f.getRuleType());
        o.put("transformation", f.getTransformation());
        o.put("defaultValue", f.getDefaultValue());
        o.put("required", Boolean.TRUE.equals(f.getRequired()));
        o.put("note", f.getNote());
        return o;
    }

    public static String snapshotJson(List<MappingFieldRuleDto> fields, ObjectMapper om) {
        ArrayNode arr = om.createArrayNode();
        if (fields != null) {
            for (MappingFieldRuleDto f : fields) arr.add(toJson(f, om));
        }
        return arr.toString();
    }
}

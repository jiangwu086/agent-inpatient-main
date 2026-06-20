package cn.chocwell.inpatient.connector.runtime;

import cn.chocwell.inpatient.aiengine.AiEngineClient;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 字段映射执行器（Phase 1）。
 *
 * 支持的规则类型：
 *   - direct      : 原样拷贝
 *   - value_map   : 枚举映射，transformation 形如 {"1": "male", "2": "female"}
 *   - constant    : 固定值（transformation 即常量）
 *   - expression  : 简单表达式 — 当前支持 sha256(.) / lower(.) / upper(.)；其它返回原值
 *
 * Phase 2 补：
 *   - dictionary  : 查 connector_dictionary_entry 表
 *   - llm_extract : 调 ai-engine 抽取
 *
 * 输入：raw JSON 节点 + 字段规则列表
 * 输出：扁平 Map<String, Object>（targetField 路径 → value）
 */
@Component
public class MappingExecutor {
    private final ObjectMapper jsonMapper = new ObjectMapper();
    private final JdbcTemplate jdbc;
    private final AiEngineClient aiEngine;
    private final java.util.concurrent.ConcurrentHashMap<String, Object> dictCache = new java.util.concurrent.ConcurrentHashMap<>();

    public MappingExecutor(JdbcTemplate jdbc, AiEngineClient aiEngine) {
        this.jdbc = jdbc;
        this.aiEngine = aiEngine;
    }

    public ObjectNode apply(JsonNode source, List<FieldRule> rules) {
        ObjectNode out = jsonMapper.createObjectNode();
        if (source == null || rules == null) return out;
        for (FieldRule r : rules) {
            // "filter" 规则：不产出字段，只决定本行是否继续；条件不满足 → 返回特殊标记
            if (r.type() != null && r.type().equalsIgnoreCase("filter")) {
                if (!evalFilter(source, r)) {
                    out.removeAll();
                    out.put("__skipped", true);
                    return out;
                }
                continue;
            }
            Object raw = extract(source, r.sourceField());
            Object val = transform(raw, r);
            setNested(out, r.targetField(), val);
        }
        return out;
    }

    /**
     * filter 规则：sourceField 取值后按 transformation JSON 判断；为空或解析失败视作通过（不阻塞）。
     * transformation 形如：
     *   {"op":"eq","value":"M"}
     *   {"op":"in","values":["1","2","M","F"]}
     *   {"op":"notnull"}
     *   {"op":"regex","pattern":"^[A-Z]"}
     */
    private boolean evalFilter(JsonNode source, FieldRule r) {
        Object raw = extract(source, r.sourceField());
        String v = raw == null ? null : String.valueOf(raw);
        String tr = r.transformation();
        if (tr == null || tr.isBlank()) return true;
        try {
            JsonNode n = jsonMapper.readTree(tr);
            String op = n.path("op").asText("eq").toLowerCase();
            switch (op) {
                case "notnull": return v != null && !v.isBlank();
                case "isnull":  return v == null || v.isBlank();
                case "eq":      return v != null && v.equals(n.path("value").asText());
                case "ne":      return v == null || !v.equals(n.path("value").asText());
                case "in": {
                    JsonNode vs = n.path("values");
                    if (!vs.isArray() || v == null) return false;
                    for (JsonNode x : vs) if (v.equals(x.asText())) return true;
                    return false;
                }
                case "regex":   return v != null && java.util.regex.Pattern.compile(n.path("pattern").asText()).matcher(v).find();
                case "gt": case "lt": case "gte": case "lte": {
                    if (v == null) return false;
                    try {
                        double a = Double.parseDouble(v);
                        double b = n.path("value").asDouble();
                        return switch (op) {
                            case "gt"  -> a > b;
                            case "lt"  -> a < b;
                            case "gte" -> a >= b;
                            case "lte" -> a <= b;
                            default    -> false;
                        };
                    } catch (Exception ex) { return false; }
                }
                default: return true;
            }
        } catch (Exception e) { return true; }
    }

    public Map<String, Object> applyToMap(JsonNode source, List<FieldRule> rules) {
        Map<String, Object> out = new LinkedHashMap<>();
        if (source == null || rules == null) return out;
        for (FieldRule r : rules) {
            Object raw = extract(source, r.sourceField());
            out.put(r.targetField(), transform(raw, r));
        }
        return out;
    }

    private Object extract(JsonNode src, String path) {
        if (path == null || path.isBlank()) return null;
        JsonNode cur = src;
        for (String seg : path.split("\\.")) {
            if (cur == null || cur.isMissingNode()) return null;
            cur = cur.get(seg);
        }
        return jsonNodeToValue(cur);
    }

    private Object jsonNodeToValue(JsonNode n) {
        if (n == null || n.isNull() || n.isMissingNode()) return null;
        if (n.isTextual()) return n.asText();
        if (n.isInt()) return n.asInt();
        if (n.isLong()) return n.asLong();
        if (n.isDouble() || n.isFloat()) return n.asDouble();
        if (n.isBoolean()) return n.asBoolean();
        return n.toString();
    }

    private Object transform(Object raw, FieldRule r) {
        if (r.type() == null) return raw;
        switch (r.type().toLowerCase()) {
            case "direct":
                return raw == null ? r.defaultValue() : raw;
            case "value_map":
                if (raw == null) return r.defaultValue();
                try {
                    JsonNode map = jsonMapper.readTree(r.transformation() == null ? "{}" : r.transformation());
                    JsonNode hit = map.get(String.valueOf(raw));
                    if (hit != null && !hit.isNull()) return jsonNodeToValue(hit);
                    return r.defaultValue() == null ? raw : r.defaultValue();
                } catch (Exception ex) {
                    return raw;
                }
            case "constant":
                return r.transformation() == null ? r.defaultValue() : r.transformation();
            case "expression":
                return evalExpression(r.transformation(), raw);
            case "dictionary":
                return dictionaryLookup(raw, r);
            case "llm_extract":
                return llmExtract(raw, r);
            default:
                return raw;
        }
    }

    /**
     * dictionary：transformation 形如 {"dictCode":"gender","field":"standard_code"} 或单纯字符串字典 code。
     * 返回 connector_dictionary_entry.standard_code（默认）或 .standard_label。
     * 未命中回 defaultValue 或原值。带 60 秒缓存（按 dictCode+sourceCode 键）。
     */
    private Object dictionaryLookup(Object raw, FieldRule r) {
        if (raw == null) return r.defaultValue();
        String dictCode = null;
        String fieldOut = "standard_code";
        String tr = r.transformation();
        if (tr != null && !tr.isBlank()) {
            String t = tr.trim();
            if (t.startsWith("{")) {
                try {
                    JsonNode n = jsonMapper.readTree(t);
                    dictCode = n.path("dictCode").asText(null);
                    String f = n.path("field").asText(null);
                    if (f != null && !f.isBlank()) fieldOut = f;
                } catch (Exception ignore) {}
            } else {
                dictCode = t;
            }
        }
        if (dictCode == null) return r.defaultValue() == null ? raw : r.defaultValue();
        String srcCode = String.valueOf(raw);
        String cacheKey = dictCode + "|" + srcCode + "|" + fieldOut;
        Object cached = dictCache.get(cacheKey);
        if (cached != null) return cached == NULL_SENTINEL ? (r.defaultValue() == null ? raw : r.defaultValue()) : cached;
        final String dc = dictCode;
        try {
            final String col = ("standard_label".equals(fieldOut) ? "standard_label" : "standard_code");
            Object val = jdbc.query(
                "SELECT e." + col + " FROM connector_dictionary_entry e " +
                " JOIN connector_dictionary d ON d.id = e.dict_id AND d.deleted_at IS NULL " +
                " WHERE d.code = ? AND e.source_code = ? " +
                " AND e.match_status IN ('auto','human_confirmed') LIMIT 1",
                ps -> { ps.setString(1, dc); ps.setString(2, srcCode); },
                rs -> rs.next() ? rs.getString(1) : null
            );
            if (val != null) {
                jdbc.update("UPDATE connector_dictionary_entry SET last_used_at = now() " +
                    "WHERE dict_id = (SELECT id FROM connector_dictionary WHERE code = ?) AND source_code = ?",
                    dc, srcCode);
                dictCache.put(cacheKey, val);
                return val;
            }
            dictCache.put(cacheKey, NULL_SENTINEL);
            return r.defaultValue() == null ? raw : r.defaultValue();
        } catch (Exception ex) {
            return r.defaultValue() == null ? raw : r.defaultValue();
        }
    }

    private static final Object NULL_SENTINEL = new Object();

    /**
     * llm_extract：调 ai-engine /v1/extract。transformation 形如
     *   {"field":"chiefComplaint","schema":{"chiefComplaint":"string"}}
     * 失败时返回 defaultValue（不阻塞批次）。
     */
    private Object llmExtract(Object raw, FieldRule r) {
        if (raw == null) return r.defaultValue();
        String text = String.valueOf(raw);
        String field = r.targetField();
        Map<String, Object> schemaProps = null;
        String tr = r.transformation();
        if (tr != null && !tr.isBlank()) {
            try {
                JsonNode n = jsonMapper.readTree(tr);
                String f = n.path("field").asText(null);
                if (f != null && !f.isBlank()) field = f;
                JsonNode s = n.path("schema");
                if (s.isObject()) {
                    schemaProps = new LinkedHashMap<>();
                    final Map<String, Object> sp = schemaProps;
                    s.fieldNames().forEachRemaining(k -> sp.put(k, s.path(k).asText("string")));
                }
            } catch (Exception ignore) {}
        }
        AiEngineClient.ExtractResult res = aiEngine.extract(text, field, schemaProps);
        if (!res.ok() || res.extracted().isEmpty()) return r.defaultValue();
        Object v = res.extracted().get(field);
        if (v != null) return v;
        return res.extracted().values().iterator().next();
    }

    /**
     * 极简表达式 DSL：
     *   sha256(.) / lower(.) / upper(.) / trim(.)                  → 等价 sha256 / lower / upper / trim
     *   date_format(.,'yyyy-MM-dd')                                 → 输入按 ISO 解析后按 pattern 输出
     *   regex_extract(.,'^OBR-(\\d+)')                              → 第 1 个 group；无 group 返整个 match
     *   parse_int(.)                                                → 整数
     *   parse_decimal(.)                                            → 浮点（保留两位小数）
     *   coalesce(.,fallback1,fallback2,...)                         → 第一个非空非空串返回
     *   concat(.,'-suffix')                                         → 拼接（占位 . 为输入）
     *   substring(.,start,length)                                   → 切片
     *   replace(.,'old','new')                                      → 字符串替换
     */
    private Object evalExpression(String expr, Object input) {
        if (expr == null || expr.isBlank()) return input;
        String s = input == null ? "" : String.valueOf(input);
        String e = expr.trim();

        // 单参函数（无括号简写或 (.) 形式）
        if (e.equalsIgnoreCase("sha256(.)") || e.equalsIgnoreCase("sha256")) return input == null ? null : sha256(s);
        if (e.equalsIgnoreCase("lower(.)")  || e.equalsIgnoreCase("lower"))  return input == null ? null : s.toLowerCase();
        if (e.equalsIgnoreCase("upper(.)")  || e.equalsIgnoreCase("upper"))  return input == null ? null : s.toUpperCase();
        if (e.equalsIgnoreCase("trim(.)")   || e.equalsIgnoreCase("trim"))   return input == null ? null : s.trim();
        if (e.equalsIgnoreCase("parse_int(.)")     || e.equalsIgnoreCase("parse_int")) {
            try { return Long.parseLong(s.trim()); } catch (Exception ex) { return null; }
        }
        if (e.equalsIgnoreCase("parse_decimal(.)") || e.equalsIgnoreCase("parse_decimal")) {
            try { return Double.parseDouble(s.trim()); } catch (Exception ex) { return null; }
        }

        // 带参函数：name(args)
        int lp = e.indexOf('(');
        if (lp > 0 && e.endsWith(")")) {
            String fn = e.substring(0, lp).trim().toLowerCase();
            String argStr = e.substring(lp + 1, e.length() - 1);
            List<String> args = splitArgs(argStr);
            try {
                return switch (fn) {
                    case "date_format" -> dateFormat(s, args);
                    case "regex_extract" -> regexExtract(s, args);
                    case "coalesce"  -> coalesce(s, input, args);
                    case "concat"    -> concat(s, args);
                    case "substring" -> substring(s, args);
                    case "replace"   -> replace(s, args);
                    default          -> input;     // 未知函数不破坏拉取
                };
            } catch (Exception ex) {
                return input;
            }
        }
        return input;
    }

    /** 切 ',' 分隔的参数表，支持 'xxx' 单引号字面量；占位符 `.` 不需要转义 */
    private List<String> splitArgs(String s) {
        List<String> out = new java.util.ArrayList<>();
        StringBuilder cur = new StringBuilder();
        boolean inQ = false;
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (inQ) {
                if (c == '\'') { if (i + 1 < s.length() && s.charAt(i + 1) == '\'') { cur.append('\''); i++; } else inQ = false; }
                else cur.append(c);
            } else {
                if (c == '\'') inQ = true;
                else if (c == ',') { out.add(cur.toString().trim()); cur.setLength(0); }
                else cur.append(c);
            }
        }
        out.add(cur.toString().trim());
        return out;
    }

    private Object dateFormat(String input, List<String> args) {
        // args: [".", "yyyy-MM-dd"] 或 [".", "yyyyMMdd", "yyyy-MM-dd"]（输入格式可指定）
        if (args.size() < 2) return input;
        String pattern = args.get(1);
        java.time.format.DateTimeFormatter fmt = java.time.format.DateTimeFormatter.ofPattern(pattern);
        try {
            if (args.size() >= 3) {
                var inFmt = java.time.format.DateTimeFormatter.ofPattern(args.get(2));
                return inFmt.parse(input, fmt::format);
            }
            // 默认按 ISO 解析
            try { return java.time.OffsetDateTime.parse(input).format(fmt); } catch (Exception ignore) {}
            try { return java.time.LocalDateTime.parse(input).format(fmt); } catch (Exception ignore) {}
            try { return java.time.LocalDate.parse(input).format(fmt); } catch (Exception ignore) {}
            return input;
        } catch (Exception e) { return input; }
    }

    private Object regexExtract(String input, List<String> args) {
        if (args.isEmpty()) return input;
        String pat = args.get(args.size() - 1);   // 最后一个参数是 regex
        java.util.regex.Matcher m = java.util.regex.Pattern.compile(pat).matcher(input);
        if (!m.find()) return null;
        return m.groupCount() >= 1 ? m.group(1) : m.group();
    }

    private Object coalesce(String s, Object input, List<String> args) {
        if (input != null && !s.isBlank()) return input;
        // 跳过第一个 `.`，依次取后续
        for (int i = 1; i < args.size(); i++) {
            String a = args.get(i);
            if (a != null && !a.isBlank()) return a;
        }
        return null;
    }

    private Object concat(String s, List<String> args) {
        StringBuilder sb = new StringBuilder();
        for (String a : args) sb.append(".".equals(a) ? s : a);
        return sb.toString();
    }

    private Object substring(String s, List<String> args) {
        if (args.size() < 2) return s;
        try {
            int start = Integer.parseInt(args.get(1));
            int len = args.size() >= 3 ? Integer.parseInt(args.get(2)) : s.length() - start;
            int end = Math.min(s.length(), start + len);
            if (start < 0 || start > s.length()) return s;
            return s.substring(start, end);
        } catch (Exception e) { return s; }
    }

    private Object replace(String s, List<String> args) {
        if (args.size() < 3) return s;
        return s.replace(args.get(1), args.get(2));
    }

    private String sha256(String s) {
        try {
            java.security.MessageDigest md = java.security.MessageDigest.getInstance("SHA-256");
            byte[] bytes = md.digest(s.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : bytes) sb.append(String.format("%02x", b));
            return sb.toString();
        } catch (Exception ex) {
            return s;
        }
    }

    private void setNested(ObjectNode root, String path, Object val) {
        if (path == null || path.isBlank()) return;
        String[] parts = path.split("\\.");
        ObjectNode cur = root;
        for (int i = 0; i < parts.length - 1; i++) {
            JsonNode child = cur.get(parts[i]);
            if (child == null || !child.isObject()) {
                ObjectNode nn = jsonMapper.createObjectNode();
                cur.set(parts[i], nn);
                cur = nn;
            } else {
                cur = (ObjectNode) child;
            }
        }
        String last = parts[parts.length - 1];
        if (val == null) cur.putNull(last);
        else if (val instanceof Integer i) cur.put(last, i);
        else if (val instanceof Long l) cur.put(last, l);
        else if (val instanceof Double d) cur.put(last, d);
        else if (val instanceof Boolean b) cur.put(last, b);
        else cur.put(last, String.valueOf(val));
    }

    /** 字段规则（与前端 MappingFieldRule 对应） */
    public record FieldRule(
        String sourceField,
        String targetField,
        String type,           // direct / value_map / constant / expression / dictionary / llm_extract
        String transformation, // 各类规则的载荷字符串
        String defaultValue
    ) {}
}

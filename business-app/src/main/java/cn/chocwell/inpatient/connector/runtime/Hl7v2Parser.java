package cn.chocwell.inpatient.connector.runtime;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.stereotype.Component;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * 极简 HL7 v2 解析器：分段 → 字段 → 组件 → 子组件。
 *
 * 支持自定义编码字符（MSH-1/MSH-2）：HL7 默认 field=|, component=^, repetition=~, escape=\, subcomp=&。
 * 输出 JSON：每个 segment 一个对象（同名段 → 数组）。字段下标从 1 开始，且 MSH-1 = '|' 自身。
 *
 * 不做：转义还原（\\F\\ 之类，业务侧用得到再补）；ED/RP 等二进制段（医院 LIS 很少）。
 */
@Component
public class Hl7v2Parser {
    private final ObjectMapper json = new ObjectMapper();

    public ObjectNode parse(String message) {
        if (message == null || message.isEmpty()) throw new IllegalArgumentException("empty HL7 message");
        // 段分隔符：HL7 规范 \r；但常见实现也用 \n / \r\n
        String[] segments = message.split("\\r\\n|\\r|\\n");
        if (segments.length == 0 || !segments[0].startsWith("MSH")) {
            throw new IllegalArgumentException("first segment must be MSH");
        }
        String msh = segments[0];
        if (msh.length() < 8) throw new IllegalArgumentException("MSH too short");

        char fieldSep = msh.charAt(3);                // MSH-1
        String enc = msh.substring(4, 8);             // MSH-2 (默认 "^~\&")
        char compSep = enc.charAt(0);
        char repSep  = enc.charAt(1);
        // escape = enc[2]
        char subSep  = enc.charAt(3);

        ObjectNode root = json.createObjectNode();
        Map<String, Integer> segCount = new LinkedHashMap<>();

        for (String seg : segments) {
            if (seg == null || seg.isEmpty()) continue;
            if (seg.length() < 3) continue;
            String name = seg.substring(0, 3);
            ObjectNode segNode = parseSegment(name, seg, fieldSep, compSep, repSep, subSep);
            int count = segCount.getOrDefault(name, 0);
            segCount.put(name, count + 1);
            if (count == 0 && !root.has(name)) {
                root.set(name, segNode);
            } else {
                // 已有同名段 → 升级为数组
                com.fasterxml.jackson.databind.JsonNode existing = root.get(name);
                ArrayNode arr;
                if (existing != null && existing.isArray()) {
                    arr = (ArrayNode) existing;
                } else {
                    arr = json.createArrayNode();
                    if (existing != null) arr.add(existing);
                    root.set(name, arr);
                }
                arr.add(segNode);
            }
        }
        return root;
    }

    private ObjectNode parseSegment(String name, String segment, char fieldSep, char compSep, char repSep, char subSep) {
        ObjectNode node = json.createObjectNode();
        // MSH 特殊：MSH-1 = fieldSep 本身，MSH-2 = 编码字符
        if ("MSH".equals(name)) {
            node.put("1", String.valueOf(fieldSep));
            // 之后字段按 fieldSep 切，第一个 token 是 "MSH"，第二个是编码字符
            String[] fields = segment.split(java.util.regex.Pattern.quote(String.valueOf(fieldSep)), -1);
            // fields[0]="MSH", fields[1]="^~\&" → 这就是 MSH-2
            for (int i = 1; i < fields.length; i++) {
                int idx = i + 1; // MSH-2 起
                putField(node, String.valueOf(idx), fields[i], compSep, repSep, subSep);
            }
            return node;
        }
        // 非 MSH：第一个 token 是段名，后续是字段
        String[] fields = segment.split(java.util.regex.Pattern.quote(String.valueOf(fieldSep)), -1);
        for (int i = 1; i < fields.length; i++) {
            putField(node, String.valueOf(i), fields[i], compSep, repSep, subSep);
        }
        return node;
    }

    private void putField(ObjectNode node, String key, String raw, char compSep, char repSep, char subSep) {
        if (raw == null || raw.isEmpty()) { node.put(key, ""); return; }
        // repetition first
        String[] reps = raw.split(java.util.regex.Pattern.quote(String.valueOf(repSep)), -1);
        if (reps.length > 1) {
            ArrayNode arr = json.createArrayNode();
            for (String rep : reps) arr.add(buildFieldValue(rep, compSep, subSep));
            node.set(key, arr);
        } else {
            node.set(key, buildFieldValue(raw, compSep, subSep));
        }
    }

    private com.fasterxml.jackson.databind.JsonNode buildFieldValue(String raw, char compSep, char subSep) {
        String[] comps = raw.split(java.util.regex.Pattern.quote(String.valueOf(compSep)), -1);
        if (comps.length == 1) {
            // 单字段值，仍要看 subcomp
            String[] subs = raw.split(java.util.regex.Pattern.quote(String.valueOf(subSep)), -1);
            if (subs.length == 1) return json.getNodeFactory().textNode(raw);
            ObjectNode sn = json.createObjectNode();
            for (int i = 0; i < subs.length; i++) sn.put(String.valueOf(i + 1), subs[i]);
            return sn;
        }
        ObjectNode cn = json.createObjectNode();
        for (int i = 0; i < comps.length; i++) {
            String c = comps[i];
            String[] subs = c.split(java.util.regex.Pattern.quote(String.valueOf(subSep)), -1);
            if (subs.length == 1) cn.put(String.valueOf(i + 1), c);
            else {
                ObjectNode sn = cn.putObject(String.valueOf(i + 1));
                for (int j = 0; j < subs.length; j++) sn.put(String.valueOf(j + 1), subs[j]);
            }
        }
        return cn;
    }

    /** 生成 ACK 报文（MSA|AA|<controlId>） */
    public String buildAck(ObjectNode parsed, boolean accepted, String reason) {
        // 复用入站编码字符
        com.fasterxml.jackson.databind.JsonNode msh = parsed.get("MSH");
        String fieldSep = msh != null && msh.path("1").isTextual() ? msh.path("1").asText() : "|";
        String enc       = msh != null && msh.path("2").isTextual() ? msh.path("2").asText() : "^~\\&";
        String sending   = textAt(msh, "3");
        String receiving = textAt(msh, "5");
        String control   = textAt(msh, "10");
        String version   = textAt(msh, "12");
        String now = java.time.LocalDateTime.now().format(java.time.format.DateTimeFormatter.ofPattern("yyyyMMddHHmmss"));

        String mshAck = String.join(fieldSep,
            "MSH",
            enc,
            receiving == null ? "AGENT" : receiving,
            "CHOCWELL",
            sending == null ? "" : sending,
            "",
            now,
            "",
            "ACK",
            control == null ? "" : control,
            "P",
            version == null ? "2.5" : version
        );
        String msa = String.join(fieldSep,
            "MSA",
            accepted ? "AA" : "AR",
            control == null ? "" : control,
            reason == null ? "" : reason
        );
        return mshAck + "\r" + msa + "\r";
    }

    private String textAt(com.fasterxml.jackson.databind.JsonNode node, String key) {
        if (node == null) return null;
        com.fasterxml.jackson.databind.JsonNode v = node.path(key);
        if (v.isTextual()) return v.asText();
        if (v.isObject()) {
            // 取第一个 component
            var it = v.fields();
            if (it.hasNext()) {
                var f = it.next().getValue();
                return f.isTextual() ? f.asText() : f.toString();
            }
        }
        return null;
    }
}

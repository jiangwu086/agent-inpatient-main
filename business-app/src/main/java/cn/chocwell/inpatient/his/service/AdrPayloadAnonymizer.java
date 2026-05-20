package cn.chocwell.inpatient.his.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * NMPA 脱敏：
 * - name        → null
 * - phone       → 仅末 4 位
 * - id_card     → SHA-256 hex
 * - address     → null
 * - patient_mrn → 末 4 位 mask
 * 保留：gender / age_band / drug / reaction / severity
 */
public final class AdrPayloadAnonymizer {
    private AdrPayloadAnonymizer() {}

    public static Map<String, Object> anonymize(Map<String, Object> src) {
        Map<String, Object> out = new LinkedHashMap<>();
        if (src == null) return out;
        for (Map.Entry<String, Object> e : src.entrySet()) {
            out.put(e.getKey(), e.getValue());
        }
        // 移除直接敏感字段
        out.put("name", null);
        out.put("patientName", null);
        out.put("address", null);
        out.put("homeAddress", null);
        if (out.containsKey("phone")) out.put("phone", lastN(asString(out.get("phone")), 4));
        if (out.containsKey("contactPhone")) out.put("contactPhone", lastN(asString(out.get("contactPhone")), 4));
        if (out.containsKey("idCard")) out.put("idCard", sha256Hex(asString(out.get("idCard"))));
        if (out.containsKey("id_card")) out.put("id_card", sha256Hex(asString(out.get("id_card"))));
        if (out.containsKey("mrn")) out.put("mrn", lastN(asString(out.get("mrn")), 4));
        if (out.containsKey("patientMrn")) out.put("patientMrn", lastN(asString(out.get("patientMrn")), 4));
        // age 转 band
        Object age = out.get("age");
        if (age instanceof Number n) {
            out.put("ageBand", ageBand(n.intValue()));
            out.remove("age");
        }
        return out;
    }

    static String lastN(String s, int n) {
        if (s == null) return null;
        if (s.length() <= n) return s;
        return s.substring(s.length() - n);
    }

    static String ageBand(int age) {
        if (age < 0) return null;
        int decade = (age / 10) * 10;
        return decade + "-" + (decade + 9) + "岁";
    }

    static String sha256Hex(String s) {
        if (s == null) return null;
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] out = md.digest(s.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(out);
        } catch (Exception e) {
            return null;
        }
    }

    static String asString(Object o) {
        return o == null ? null : o.toString();
    }
}

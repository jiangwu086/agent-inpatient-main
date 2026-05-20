package cn.chocwell.inpatient.his;

import cn.chocwell.inpatient.his.service.AdrPayloadAnonymizer;
import org.junit.jupiter.api.Test;

import java.util.LinkedHashMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class AdrPayloadAnonymizeTest {

    @Test
    void nameRemoved() {
        Map<String, Object> in = new LinkedHashMap<>();
        in.put("name", "张三");
        in.put("patientName", "李四");
        Map<String, Object> out = AdrPayloadAnonymizer.anonymize(in);
        assertNull(out.get("name"));
        assertNull(out.get("patientName"));
    }

    @Test
    void phoneKeepsLast4() {
        Map<String, Object> in = new LinkedHashMap<>();
        in.put("phone", "13812345678");
        Map<String, Object> out = AdrPayloadAnonymizer.anonymize(in);
        assertEquals("5678", out.get("phone"));
    }

    @Test
    void idCardHashed() {
        Map<String, Object> in = new LinkedHashMap<>();
        in.put("idCard", "110101199001011234");
        Map<String, Object> out = AdrPayloadAnonymizer.anonymize(in);
        String hashed = (String) out.get("idCard");
        assertNotNull(hashed);
        assertEquals(64, hashed.length());
        assertNotEquals("110101199001011234", hashed);
    }

    @Test
    void addressNullified() {
        Map<String, Object> in = new LinkedHashMap<>();
        in.put("homeAddress", "上海市 xx 区");
        Map<String, Object> out = AdrPayloadAnonymizer.anonymize(in);
        assertNull(out.get("homeAddress"));
    }

    @Test
    void mrnLast4() {
        Map<String, Object> in = new LinkedHashMap<>();
        in.put("patientMrn", "00001234");
        Map<String, Object> out = AdrPayloadAnonymizer.anonymize(in);
        assertEquals("1234", out.get("patientMrn"));
    }

    @Test
    void ageConvertedToBand() {
        Map<String, Object> in = new LinkedHashMap<>();
        in.put("age", 65);
        Map<String, Object> out = AdrPayloadAnonymizer.anonymize(in);
        assertEquals("60-69岁", out.get("ageBand"));
        assertFalse(out.containsKey("age"));
    }

    @Test
    void otherFieldsPreserved() {
        Map<String, Object> in = new LinkedHashMap<>();
        in.put("drugName", "万古霉素");
        in.put("severity", "general");
        in.put("gender", "M");
        Map<String, Object> out = AdrPayloadAnonymizer.anonymize(in);
        assertEquals("万古霉素", out.get("drugName"));
        assertEquals("general", out.get("severity"));
        assertEquals("M", out.get("gender"));
    }

    @Test
    void nullInputReturnsEmpty() {
        Map<String, Object> out = AdrPayloadAnonymizer.anonymize(null);
        assertTrue(out.isEmpty());
    }
}

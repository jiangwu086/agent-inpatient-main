package cn.chocwell.inpatient.prompt;

import cn.chocwell.inpatient.prompt.dto.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertTrue;

class PromptDtoTest {
    private final ObjectMapper om = new ObjectMapper();

    @Test
    void versionDtoSerializesVariables() throws Exception {
        PromptVersionDto v = new PromptVersionDto();
        v.setId(1L);
        v.setVersion(2);
        v.setContent("Hello {{patient}}");
        v.setStatus("canary");
        v.setCanaryPct(10);
        v.setVariables(List.of("patient", "drug"));
        String json = om.writeValueAsString(v);
        assertTrue(json.contains("\"canaryPct\":10"));
        assertTrue(json.contains("\"variables\":[\"patient\",\"drug\"]"));
    }

    @Test
    void testCaseDtoHasInputAndExpectedKeywords() throws Exception {
        PromptTestCaseDto c = new PromptTestCaseDto();
        c.setId("c1");
        c.setName("eGFR < 60");
        c.setInput(Map.of("patient", "P001", "drug", "万古霉素"));
        c.setExpectedKeywords(List.of("剂量", "调整"));
        String json = om.writeValueAsString(c);
        assertTrue(json.contains("\"expectedKeywords\":[\"剂量\",\"调整\"]"));
        assertTrue(json.contains("\"input\":"));
    }
}

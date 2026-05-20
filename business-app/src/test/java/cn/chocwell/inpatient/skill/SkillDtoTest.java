package cn.chocwell.inpatient.skill;

import cn.chocwell.inpatient.skill.dto.SkillDto;
import cn.chocwell.inpatient.skill.dto.SkillInvocationDto;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertTrue;

class SkillDtoTest {
    private final ObjectMapper om = new ObjectMapper();

    @Test
    void skillDtoSerializesFields() throws Exception {
        SkillDto d = new SkillDto();
        d.setId(1L);
        d.setCode("creatinine_clearance");
        d.setName("肌酐清除率计算");
        d.setCategory("药学计算");
        d.setType("function_call");
        d.setStatus("active");
        d.setSource("Skill 系统");
        d.setVersion("1.2.0");
        d.setTimeoutMs(15000);
        d.setIsSubscribed(true);
        String json = om.writeValueAsString(d);
        assertTrue(json.contains("\"timeoutMs\":15000"));
        assertTrue(json.contains("\"isSubscribed\":true"));
        assertTrue(json.contains("\"source\":\"Skill 系统\""));
    }

    @Test
    void invocationDtoFields() throws Exception {
        SkillInvocationDto d = new SkillInvocationDto();
        d.setId(1L);
        d.setInvocationId("uuid-1");
        d.setSkillId(7L);
        d.setExecutionId(100L);
        d.setStatus("completed");
        d.setHttpStatus(200);
        d.setDurationMs(1234L);
        String json = om.writeValueAsString(d);
        assertTrue(json.contains("\"executionId\":100"));
        assertTrue(json.contains("\"httpStatus\":200"));
        assertTrue(json.contains("\"durationMs\":1234"));
    }
}

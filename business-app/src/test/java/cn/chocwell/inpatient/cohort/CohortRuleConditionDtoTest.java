package cn.chocwell.inpatient.cohort;

import cn.chocwell.inpatient.cohort.dto.CohortRuleConditionDto;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class CohortRuleConditionDtoTest {

    @Test
    void serializeRoundTrip() throws Exception {
        CohortRuleConditionDto d = new CohortRuleConditionDto();
        d.setField("lab");
        d.setFieldDetail("eGFR");
        d.setOperator("<");
        d.setValue(60);
        d.setLogicOp("AND");
        d.setSortOrder(1);

        ObjectMapper json = new ObjectMapper();
        String s = json.writeValueAsString(d);
        assertTrue(s.contains("\"field\":\"lab\""));
        assertTrue(s.contains("\"fieldDetail\":\"eGFR\""));
        assertTrue(s.contains("\"operator\":\"<\""));

        CohortRuleConditionDto back = json.readValue(s, CohortRuleConditionDto.class);
        assertEquals("lab", back.getField());
        assertEquals("eGFR", back.getFieldDetail());
        assertEquals("<", back.getOperator());
        assertEquals(60, ((Number) back.getValue()).intValue());
    }
}

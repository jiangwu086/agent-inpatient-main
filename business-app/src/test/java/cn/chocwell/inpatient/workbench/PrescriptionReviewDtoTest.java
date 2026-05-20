package cn.chocwell.inpatient.workbench;

import cn.chocwell.inpatient.workbench.dto.PrescriptionReviewDto;
import cn.chocwell.inpatient.workbench.service.PrescriptionReviewService;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Method;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class PrescriptionReviewDtoTest {

    @Test
    void rowToDtoComposesDosageText() throws Exception {
        PrescriptionReviewService svc = new PrescriptionReviewService(null);
        Map<String, Object> row = new LinkedHashMap<>();
        row.put("id", 1001L);
        row.put("patientId", 42L);
        row.put("patientName", "张三");
        row.put("drugName", "万古霉素");
        row.put("dosage", new BigDecimal("1.000"));
        row.put("dosageUnit", "g");
        row.put("frequency", "q12h");
        row.put("route", "iv");
        row.put("aiRiskLevel", "high");
        row.put("aiFindingsJson", "[{\"level\":\"high\",\"title\":\"肾功能不全\"}]");
        row.put("reviewStatus", "pending");
        row.put("createdAt", OffsetDateTime.now());

        Method m = PrescriptionReviewService.class.getDeclaredMethod("rowToDto", Map.class);
        m.setAccessible(true);
        PrescriptionReviewDto d = (PrescriptionReviewDto) m.invoke(svc, row);

        assertEquals(1001L, d.getId());
        assertEquals("万古霉素", d.getDrugName());
        assertEquals("1g q12h iv", d.getDosageText());
        assertEquals("high", d.getAiRiskLevel());
        assertEquals("pending", d.getReviewStatus());
        assertEquals(1, d.getAiFindings().size());
        assertEquals("肾功能不全", d.getAiFindings().get(0).get("title"));
    }
}

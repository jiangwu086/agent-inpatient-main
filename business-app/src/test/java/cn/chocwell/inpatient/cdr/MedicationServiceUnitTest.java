package cn.chocwell.inpatient.cdr;

import cn.chocwell.inpatient.cdr.dto.PatientMedicationDto;
import cn.chocwell.inpatient.cdr.service.MedicationService;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Method;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class MedicationServiceUnitTest {

    @Test
    void parsesExtensionAiFlagAndAntibioticFlag() throws Exception {
        MedicationService svc = new MedicationService(null);
        Map<String, Object> row = new LinkedHashMap<>();
        row.put("id", 1L);
        row.put("drugName", "头孢曲松");
        row.put("atcCode", "J01DD04");
        row.put("dosage", new BigDecimal("2.000"));
        row.put("dosageUnit", "g");
        row.put("frequency", "q12h");
        row.put("route", "iv");
        row.put("status", "active");
        row.put("startAt", OffsetDateTime.now());
        row.put("extensionJson", "{\"aiFlag\":\"medium\",\"aiNote\":\"剂量需评估\",\"isHighRisk\":true}");

        Method m = MedicationService.class.getDeclaredMethod("toDto", Map.class);
        m.setAccessible(true);
        PatientMedicationDto d = (PatientMedicationDto) m.invoke(svc, row);

        assertEquals("头孢曲松", d.getDrug());
        assertEquals("medium", d.getAiFlag());
        assertEquals("剂量需评估", d.getAiNote());
        assertTrue(d.getIsAntibiotic());
        assertTrue(d.getIsHighRisk());
        assertEquals("long_term", d.getType());
        assertEquals("2g q12h iv", d.getDose() + " " + d.getFreq() + " " + d.getRoute());
    }
}

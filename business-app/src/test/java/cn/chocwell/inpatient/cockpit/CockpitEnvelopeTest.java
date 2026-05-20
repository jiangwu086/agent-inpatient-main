package cn.chocwell.inpatient.cockpit;

import cn.chocwell.inpatient.cockpit.dto.CockpitDirectorDataDto;
import cn.chocwell.inpatient.cockpit.dto.CockpitEnvelope;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.time.OffsetDateTime;

import static org.junit.jupiter.api.Assertions.*;

class CockpitEnvelopeTest {

    @Test
    void envelopeBuildsExpectedShape() {
        CockpitDirectorDataDto data = new CockpitDirectorDataDto();
        data.setHospital("某医院");
        data.setDepartment("药剂科");

        LocalDate asOf = LocalDate.of(2026, 5, 20);
        OffsetDateTime now = OffsetDateTime.now();

        CockpitEnvelope<CockpitDirectorDataDto> env = CockpitEnvelope.of(asOf, now, data);
        assertEquals(asOf, env.getAsOf());
        assertEquals(now, env.getGeneratedAt());
        assertSame(data, env.getData());
        assertEquals("某医院", env.getData().getHospital());
    }

    @Test
    void envelopeSerializesAndRoundtrips() throws Exception {
        ObjectMapper om = new ObjectMapper().registerModule(new JavaTimeModule());
        om.findAndRegisterModules();

        CockpitDirectorDataDto data = new CockpitDirectorDataDto();
        data.setHospital("中心医院");
        CockpitDirectorDataDto.Workload w = new CockpitDirectorDataDto.Workload();
        w.setTodayReview(12);
        w.setMonthReview(345);
        data.setWorkload(w);

        CockpitEnvelope<CockpitDirectorDataDto> env =
                CockpitEnvelope.of(LocalDate.now(), OffsetDateTime.now(), data);

        String json = om.writeValueAsString(env);
        assertTrue(json.contains("\"asOf\""));
        assertTrue(json.contains("\"generatedAt\""));
        assertTrue(json.contains("\"data\""));
        assertTrue(json.contains("\"workload\""));
        assertTrue(json.contains("\"todayReview\":12"));
    }
}

package cn.chocwell.inpatient.settings;

import cn.chocwell.inpatient.settings.service.AlertService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Method;

import static org.junit.jupiter.api.Assertions.assertEquals;

class AlertSeverityMappingTest {

    @Test
    void mapSeverityNormalizesCommonAliases() throws Exception {
        AlertService svc = new AlertService(null, new ObjectMapper(), null);
        Method m = AlertService.class.getDeclaredMethod("mapSeverity", String.class);
        m.setAccessible(true);

        assertEquals("critical", m.invoke(svc, "critical"));
        assertEquals("critical", m.invoke(svc, "fatal"));
        assertEquals("critical", m.invoke(svc, "page"));
        assertEquals("warning", m.invoke(svc, "warning"));
        assertEquals("warning", m.invoke(svc, "WARN"));
        assertEquals("info", m.invoke(svc, "info"));
        assertEquals("info", m.invoke(svc, "low"));
        assertEquals("warning", m.invoke(svc, (Object) null));
    }
}

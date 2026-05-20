package cn.chocwell.inpatient.connector;

import cn.chocwell.inpatient.connector.service.MappingService;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Method;

import static org.junit.jupiter.api.Assertions.*;

class MappingVersionNextTest {

    @Test
    void nextVersionIncrements() throws Exception {
        MappingService svc = new MappingService(null, null, null, null, null);
        Method m = MappingService.class.getDeclaredMethod("nextVersion", String.class);
        m.setAccessible(true);
        assertEquals("v1", m.invoke(svc, (Object) null));
        assertEquals("v1", m.invoke(svc, ""));
        assertEquals("v2", m.invoke(svc, "v1"));
        assertEquals("v11", m.invoke(svc, "v10"));
    }
}

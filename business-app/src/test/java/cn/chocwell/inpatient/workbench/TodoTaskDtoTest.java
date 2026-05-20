package cn.chocwell.inpatient.workbench;

import cn.chocwell.inpatient.workbench.dto.TodoTaskDto;
import cn.chocwell.inpatient.workbench.service.TodoTaskService;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Method;
import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class TodoTaskDtoTest {

    @Test
    void rowToDtoParsesOriginsJson() throws Exception {
        TodoTaskService svc = new TodoTaskService(null);
        Map<String, Object> row = new LinkedHashMap<>();
        row.put("id", 9L);
        row.put("type", "monitoring");
        row.put("title", "肾功能动态监护");
        row.put("riskLevel", "high");
        row.put("status", "pending");
        row.put("createdAt", OffsetDateTime.now());
        row.put("originsJson", "[{\"type\":\"ward\",\"label\":\"RICU\"}]");

        Method m = TodoTaskService.class.getDeclaredMethod("toDto", Map.class);
        m.setAccessible(true);
        TodoTaskDto d = (TodoTaskDto) m.invoke(svc, row);

        assertEquals(9L, d.getId());
        assertEquals("monitoring", d.getType());
        assertEquals("high", d.getRiskLevel());
        assertEquals(1, d.getOrigins().size());
        assertEquals("ward", d.getOrigins().get(0).get("type"));
    }
}

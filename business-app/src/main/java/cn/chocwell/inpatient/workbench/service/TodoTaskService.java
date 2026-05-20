package cn.chocwell.inpatient.workbench.service;

import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.workbench.dto.TodoTaskDto;
import cn.chocwell.inpatient.workbench.mapper.TodoTaskMapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;

import java.time.OffsetDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class TodoTaskService {

    private final TodoTaskMapper mapper;
    private final ObjectMapper json = new ObjectMapper();

    public TodoTaskService(TodoTaskMapper mapper) {
        this.mapper = mapper;
    }

    public PageResult<TodoTaskDto> page(long page, long size, String type, String origin, Long deptId,
                                        String risk, String status, Long assignedTo, Integer slaWithinHours) {
        Page<Map<String, Object>> p = new Page<>(page, Math.min(200, size));
        var res = mapper.selectTodoPage(p, type, origin, deptId, risk, status, assignedTo, slaWithinHours);
        List<TodoTaskDto> items = res.getRecords().stream().map(this::toDto).collect(Collectors.toList());
        return PageResult.of(items, res.getTotal(), res.getCurrent(), res.getSize());
    }

    private TodoTaskDto toDto(Map<String, Object> row) {
        TodoTaskDto d = new TodoTaskDto();
        d.setId(asLong(row.get("id")));
        d.setType((String) row.get("type"));
        d.setTitle((String) row.get("title"));
        d.setDescription((String) row.get("description"));
        d.setRiskLevel((String) row.get("riskLevel"));
        d.setStatus((String) row.get("status"));
        d.setSlaDueAt(asTs(row.get("slaDueAt")));
        d.setCreatedAt(asTs(row.get("createdAt")));
        d.setLink((String) row.get("link"));
        Object asg = row.get("assignedTo");
        if (asg != null) d.setAssignedTo(asg.toString());
        d.setOrigins(parseList(row.get("originsJson")));
        return d;
    }

    private List<Map<String, Object>> parseList(Object raw) {
        if (raw == null) return Collections.emptyList();
        try {
            return json.readValue(raw.toString(), new TypeReference<List<Map<String, Object>>>() {});
        } catch (Exception e) {
            return Collections.emptyList();
        }
    }

    private static Long asLong(Object o) {
        return o == null ? null : ((Number) o).longValue();
    }

    private static OffsetDateTime asTs(Object o) {
        return o instanceof OffsetDateTime t ? t : null;
    }
}

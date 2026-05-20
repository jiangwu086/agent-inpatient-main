package cn.chocwell.inpatient.workbench.service;

import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.util.IdGenerator;
import cn.chocwell.inpatient.common.web.CurrentUserHolder;
import cn.chocwell.inpatient.workbench.dto.TodoTaskDto;
import cn.chocwell.inpatient.workbench.entity.TodoTask;
import cn.chocwell.inpatient.workbench.mapper.TodoTaskMapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class TodoTaskService {

    private final TodoTaskMapper mapper;
    private final ObjectMapper json = new ObjectMapper();

    @Autowired(required = false)
    private IdGenerator idGen;

    public TodoTaskService(TodoTaskMapper mapper) {
        this.mapper = mapper;
    }

    /**
     * 通用待办创建接口：其他模块（cohort / report 等）在创建跨模块任务时调用。
     */
    @Transactional
    public TodoTask create(TodoTask t) {
        if (t == null || t.getTaskType() == null || t.getTitle() == null) {
            throw new IllegalArgumentException("taskType / title required");
        }
        if (t.getId() == null) {
            t.setId(idGen == null ? System.nanoTime() : idGen.nextId());
        }
        if (t.getStatus() == null) t.setStatus("pending");
        if (t.getOriginsJson() == null) t.setOriginsJson("[]");
        if (t.getOrgId() == null) t.setOrgId(1L);
        if (t.getCreatedAt() == null) t.setCreatedAt(OffsetDateTime.now());
        if (t.getUpdatedAt() == null) t.setUpdatedAt(OffsetDateTime.now());
        var u = CurrentUserHolder.get();
        if (u != null && t.getAssignedToId() == null) {
            // 默认不指派；如果业务需要可由 caller 自行指定
        }
        mapper.insertWithJson(t);
        return t;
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

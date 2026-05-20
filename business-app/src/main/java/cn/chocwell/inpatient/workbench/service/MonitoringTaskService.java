package cn.chocwell.inpatient.workbench.service;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.web.CurrentUserHolder;
import cn.chocwell.inpatient.workbench.dto.MonitoringTaskDto;
import cn.chocwell.inpatient.workbench.entity.MonitoringTask;
import cn.chocwell.inpatient.workbench.mapper.MonitoringTaskMapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class MonitoringTaskService {

    private final MonitoringTaskMapper mapper;
    private final ObjectMapper json = new ObjectMapper();

    public MonitoringTaskService(MonitoringTaskMapper mapper) {
        this.mapper = mapper;
    }

    public PageResult<MonitoringTaskDto> page(long page, long size, String status, String risk,
                                              String type, Long assignedTo, Long deptId) {
        Page<Map<String, Object>> p = new Page<>(page, Math.min(200, size));
        var res = mapper.selectTaskPage(p, status, risk, type, assignedTo, deptId);
        List<MonitoringTaskDto> items = res.getRecords().stream()
                .map(this::rowToDto).collect(Collectors.toList());
        return PageResult.of(items, res.getTotal(), res.getCurrent(), res.getSize());
    }

    public MonitoringTaskDto detail(Long id) {
        MonitoringTask t = mapper.selectById(id);
        if (t == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        return entityToDto(t);
    }

    @Transactional
    public MonitoringTaskDto resolve(Long id, String note) {
        MonitoringTask t = mapper.selectById(id);
        if (t == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        t.setStatus("handled");
        t.setHandlerNote(note);
        t.setHandledAt(OffsetDateTime.now());
        var cu = CurrentUserHolder.get();
        if (cu != null) t.setHandledBy(cu.getId());
        mapper.updateById(t);
        return detail(id);
    }

    @Transactional
    public MonitoringTaskDto escalate(Long id, Long assigneeId, String note) {
        MonitoringTask t = mapper.selectById(id);
        if (t == null) throw new BusinessException(ErrorCode.NOT_FOUND);
        if (assigneeId != null) t.setAssignedTo(assigneeId);
        t.setStatus("in_progress");
        t.setHandlerNote(note);
        mapper.updateById(t);
        return detail(id);
    }

    private MonitoringTaskDto rowToDto(Map<String, Object> row) {
        MonitoringTaskDto d = new MonitoringTaskDto();
        d.setId(asLong(row.get("id")));
        d.setPatientId(asLong(row.get("patientId")));
        d.setPatientName((String) row.get("patientName"));
        d.setPatientMrn((String) row.get("patientMrn"));
        d.setBedNo((String) row.get("bedNo"));
        d.setDeptId(asLong(row.get("deptId")));
        d.setDeptName((String) row.get("deptName"));
        d.setTaskType((String) row.get("taskType"));
        d.setTitle((String) row.get("title"));
        d.setDescription((String) row.get("description"));
        d.setRiskLevel((String) row.get("riskLevel"));
        d.setStatus((String) row.get("status"));
        d.setAssignedTo(asLong(row.get("assignedTo")));
        d.setSlaDueAt(asTs(row.get("slaDueAt")));
        d.setCreatedAt(asTs(row.get("createdAt")));
        d.setHandledAt(asTs(row.get("handledAt")));
        d.setHandledBy(asLong(row.get("handledBy")));
        d.setHandlerNote((String) row.get("handlerNote"));
        d.setOrigins(parseList(row.get("originsJson")));
        return d;
    }

    private MonitoringTaskDto entityToDto(MonitoringTask t) {
        MonitoringTaskDto d = new MonitoringTaskDto();
        d.setId(t.getId());
        d.setPatientId(t.getPatientId());
        d.setDeptId(t.getDeptId());
        d.setTaskType(t.getTaskType());
        d.setTitle(t.getTitle());
        d.setDescription(t.getDescription());
        d.setRiskLevel(t.getRiskLevel());
        d.setStatus(t.getStatus());
        d.setAssignedTo(t.getAssignedTo());
        d.setSlaDueAt(t.getSlaDueAt());
        d.setCreatedAt(t.getCreatedAt());
        d.setHandledAt(t.getHandledAt());
        d.setHandledBy(t.getHandledBy());
        d.setHandlerNote(t.getHandlerNote());
        d.setOrigins(parseList(t.getOriginsJson()));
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

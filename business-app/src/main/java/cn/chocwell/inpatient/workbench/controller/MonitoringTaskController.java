package cn.chocwell.inpatient.workbench.controller;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import cn.chocwell.inpatient.workbench.dto.MonitoringTaskDto;
import cn.chocwell.inpatient.workbench.service.MonitoringTaskService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/workbench/monitoring-tasks")
@Tag(name = "工作台 · 用药监护")
public class MonitoringTaskController {

    private final MonitoringTaskService service;

    public MonitoringTaskController(MonitoringTaskService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(summary = "监护任务列表")
    @RequiresPermission("monitoring:view")
    public Result<PageResult<MonitoringTaskDto>> list(@RequestParam(defaultValue = "1") long page,
                                                      @RequestParam(defaultValue = "20") long size,
                                                      @RequestParam(required = false) String status,
                                                      @RequestParam(required = false) String risk,
                                                      @RequestParam(required = false) String type,
                                                      @RequestParam(required = false) Long assignedTo,
                                                      @RequestParam(name = "dept", required = false) Long deptId) {
        return Result.ok(service.page(page, size, status, risk, type, assignedTo, deptId));
    }

    @GetMapping("/{id}")
    @Operation(summary = "监护任务详情")
    @RequiresPermission("monitoring:view")
    public Result<MonitoringTaskDto> detail(@PathVariable Long id) {
        return Result.ok(service.detail(id));
    }

    @PostMapping("/{id}/_resolve")
    @Operation(summary = "标记完成")
    @RequiresPermission("monitoring:handle")
    @AuditLog(action = "monitoring_resolve", resourceType = "monitoring_task",
              module = "workbench", category = "data", risk = "medium")
    public Result<MonitoringTaskDto> resolve(@PathVariable Long id, @RequestBody(required = false) Map<String, String> req) {
        return Result.ok(service.resolve(id, req == null ? null : req.get("note")));
    }

    @PostMapping("/{id}/_escalate")
    @Operation(summary = "升级 / 转派")
    @RequiresPermission("monitoring:handle")
    @AuditLog(action = "monitoring_escalate", resourceType = "monitoring_task",
              module = "workbench", category = "data", risk = "medium")
    public Result<MonitoringTaskDto> escalate(@PathVariable Long id, @RequestBody Map<String, Object> req) {
        Long assignee = null;
        if (req != null && req.get("assigneeId") != null) {
            assignee = ((Number) req.get("assigneeId")).longValue();
        }
        String note = req == null ? null : (String) req.get("note");
        return Result.ok(service.escalate(id, assignee, note));
    }
}

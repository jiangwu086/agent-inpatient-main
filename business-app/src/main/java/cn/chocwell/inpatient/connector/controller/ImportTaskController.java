package cn.chocwell.inpatient.connector.controller;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import cn.chocwell.inpatient.connector.dto.ImportTaskCreateRequest;
import cn.chocwell.inpatient.connector.dto.ImportTaskDto;
import cn.chocwell.inpatient.connector.dto.ImportTaskEventDto;
import cn.chocwell.inpatient.connector.service.ImportTaskService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/connector/import-tasks")
@Tag(name = "Connector · Import Task")
public class ImportTaskController {
    private final ImportTaskService service;

    public ImportTaskController(ImportTaskService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(summary = "导入任务列表")
    @RequiresPermission("connector:import")
    public Result<PageResult<ImportTaskDto>> list(@RequestParam(defaultValue = "1") long page,
                                                  @RequestParam(defaultValue = "20") long size,
                                                  @RequestParam(required = false) String q,
                                                  @RequestParam(required = false) String status,
                                                  @RequestParam(required = false) Long connectorId) {
        return Result.ok(service.page(page, size, q, status, connectorId));
    }

    @GetMapping("/{id}")
    @Operation(summary = "导入任务详情")
    @RequiresPermission("connector:import")
    public Result<ImportTaskDto> detail(@PathVariable Long id) {
        return Result.ok(service.detail(id));
    }

    @PostMapping
    @Operation(summary = "创建导入任务")
    @RequiresPermission("connector:import")
    @AuditLog(action = "import_create", resourceType = "import_task", module = "connector", category = "data_event", risk = "medium")
    public Result<ImportTaskDto> create(@Valid @RequestBody ImportTaskCreateRequest req) {
        return Result.ok(service.create(req));
    }

    @PostMapping("/{id}/_start")
    @Operation(summary = "启动")
    @RequiresPermission("connector:import")
    @AuditLog(action = "import_start", resourceType = "import_task", module = "connector", category = "data_event", risk = "medium")
    public Result<ImportTaskDto> start(@PathVariable Long id) {
        return Result.ok(service.start(id));
    }

    @PostMapping("/{id}/_pause")
    @Operation(summary = "暂停")
    @RequiresPermission("connector:import")
    @AuditLog(action = "import_pause", resourceType = "import_task", module = "connector", category = "data_event")
    public Result<ImportTaskDto> pause(@PathVariable Long id) {
        return Result.ok(service.pause(id));
    }

    @PostMapping("/{id}/_resume")
    @Operation(summary = "恢复")
    @RequiresPermission("connector:import")
    @AuditLog(action = "import_resume", resourceType = "import_task", module = "connector", category = "data_event")
    public Result<ImportTaskDto> resume(@PathVariable Long id) {
        return Result.ok(service.resume(id));
    }

    @PostMapping("/{id}/_cancel")
    @Operation(summary = "取消")
    @RequiresPermission("connector:import")
    @AuditLog(action = "import_cancel", resourceType = "import_task", module = "connector", category = "data_event", risk = "high")
    public Result<ImportTaskDto> cancel(@PathVariable Long id) {
        return Result.ok(service.cancel(id));
    }

    @PostMapping("/{id}/_retry")
    @Operation(summary = "重试")
    @RequiresPermission("connector:import")
    @AuditLog(action = "import_retry", resourceType = "import_task", module = "connector", category = "data_event", risk = "medium")
    public Result<ImportTaskDto> retry(@PathVariable Long id) {
        return Result.ok(service.retry(id));
    }

    @GetMapping("/{id}/events")
    @Operation(summary = "任务事件日志")
    @RequiresPermission("connector:import")
    public Result<PageResult<ImportTaskEventDto>> events(@PathVariable Long id,
                                                         @RequestParam(defaultValue = "1") long page,
                                                         @RequestParam(defaultValue = "50") long size,
                                                         @RequestParam(required = false) String level) {
        return Result.ok(service.eventPage(id, page, size, level));
    }

    @PostMapping("/{id}/lines/{lineNo}/_retry")
    @Operation(summary = "重试失败行")
    @RequiresPermission("connector:import")
    @AuditLog(action = "import_retry_line", resourceType = "import_task", module = "connector", category = "data_event")
    public Result<Map<String, Object>> retryLine(@PathVariable Long id, @PathVariable Integer lineNo) {
        return Result.ok(service.retryLine(id, lineNo));
    }
}

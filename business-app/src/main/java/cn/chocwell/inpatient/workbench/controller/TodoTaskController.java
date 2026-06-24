package cn.chocwell.inpatient.workbench.controller;

import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import cn.chocwell.inpatient.workbench.dto.TodoTaskDto;
import cn.chocwell.inpatient.workbench.service.TodoTaskService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/workbench/todo-tasks")
@Tag(name = "工作台 · 待办")
public class TodoTaskController {

    private final TodoTaskService service;

    public TodoTaskController(TodoTaskService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(summary = "待办聚合（UNION 多源）")
    @RequiresPermission("workbench:view")
    public Result<PageResult<TodoTaskDto>> list(@RequestParam(defaultValue = "1") long page,
                                                @RequestParam(defaultValue = "20") long size,
                                                @RequestParam(required = false) String type,
                                                @RequestParam(required = false) String origin,
                                                @RequestParam(name = "dept", required = false) Long deptId,
                                                @RequestParam(required = false) String risk,
                                                @RequestParam(required = false) String status,
                                                @RequestParam(required = false) Long assignedTo,
                                                @RequestParam(required = false) Integer slaWithinHours) {
        return Result.ok(service.page(page, size, type, origin, deptId, risk, status, assignedTo, slaWithinHours));
    }

    @PostMapping("/{id}/_archive")
    @Operation(summary = "归档待办")
    @RequiresPermission("workbench:view")
    public Result<Void> archive(@PathVariable Long id,
                                @RequestParam(required = false) String source) {
        service.archive(source, id);
        return Result.ok(null);
    }

    @PostMapping("/{id}/_restore")
    @Operation(summary = "恢复归档待办")
    @RequiresPermission("workbench:view")
    public Result<Void> restore(@PathVariable Long id,
                                @RequestParam(required = false) String source) {
        service.restore(source, id);
        return Result.ok(null);
    }
}

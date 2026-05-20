package cn.chocwell.inpatient.his.controller;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import cn.chocwell.inpatient.his.service.ProgressNoteWritebackService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/his/progress-notes")
@Tag(name = "HIS · 病程回写")
public class ProgressNoteWritebackController {

    private final ProgressNoteWritebackService service;

    public ProgressNoteWritebackController(ProgressNoteWritebackService service) {
        this.service = service;
    }

    @GetMapping
    @Operation(summary = "病程回写列表")
    @RequiresPermission("his:push_manage")
    public Result<PageResult<Map<String, Object>>> list(@RequestParam(defaultValue = "1") long page,
                                                        @RequestParam(defaultValue = "20") long size,
                                                        @RequestParam(required = false) String status) {
        return Result.ok(service.page(page, size, status));
    }

    @PostMapping("/{id}/_retry")
    @Operation(summary = "病程回写重试")
    @RequiresPermission("his:push_manage")
    @AuditLog(action = "progress_note_retry", resourceType = "progress_note_writeback",
              module = "his", category = "admin", risk = "high")
    public Result<Map<String, Object>> retry(@PathVariable Long id) {
        var pn = service.retry(id);
        return Result.ok(Map.of("id", pn.getId(), "status", pn.getHisWritebackStatus()));
    }
}

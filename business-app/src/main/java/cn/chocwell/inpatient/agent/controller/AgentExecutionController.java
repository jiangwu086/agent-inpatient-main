package cn.chocwell.inpatient.agent.controller;

import cn.chocwell.inpatient.agent.dto.AgentExecutionDetailDto;
import cn.chocwell.inpatient.agent.dto.AgentExecutionDto;
import cn.chocwell.inpatient.agent.dto.PatientAgentRunDto;
import cn.chocwell.inpatient.agent.service.AgentExecutionService;
import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/agent")
@Tag(name = "Agent · 执行记录")
public class AgentExecutionController {
    private final AgentExecutionService executionService;

    public AgentExecutionController(AgentExecutionService executionService) {
        this.executionService = executionService;
    }

    @GetMapping("/executions")
    @Operation(summary = "执行记录列表")
    @RequiresPermission("agent:manage")
    public Result<PageResult<AgentExecutionDto>> list(@RequestParam(defaultValue = "1") long page,
                                                      @RequestParam(defaultValue = "20") long size,
                                                      @RequestParam(required = false) Long agentId,
                                                      @RequestParam(required = false) String status,
                                                      @RequestParam(required = false) String triggerType,
                                                      @RequestParam(required = false) Long patientId,
                                                      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime from,
                                                      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime to) {
        return Result.ok(executionService.page(page, size, agentId, status, triggerType, patientId, from, to));
    }

    @GetMapping("/executions/{id}")
    @Operation(summary = "执行详情")
    @RequiresPermission("agent:manage")
    public Result<AgentExecutionDetailDto> detail(@PathVariable Long id) {
        return Result.ok(executionService.detail(id));
    }

    @PostMapping("/executions/{id}/_retry")
    @Operation(summary = "重试执行")
    @RequiresPermission("agent:manage")
    @AuditLog(action = "agent_execution_retry", resourceType = "agent_execution", module = "agent", category = "operation", risk = "medium")
    public Result<Map<String, Object>> retry(@PathVariable Long id) {
        return Result.ok(executionService.retry(id));
    }

    @DeleteMapping("/executions/{id}")
    @Operation(summary = "软删除执行记录（AI 报告）")
    @RequiresPermission("agent:manage")
    @AuditLog(action = "agent_execution_delete", resourceType = "agent_execution", module = "agent", category = "operation", risk = "medium")
    public Result<Void> delete(@PathVariable Long id) {
        executionService.delete(id);
        return Result.ok();
    }

    @PostMapping("/executions/{id}/_decision")
    @Operation(summary = "药师对 AI 报告做决策（approve / revise / reject）— 落库以便刷新归类")
    @RequiresPermission("agent:manage")
    @AuditLog(action = "agent_execution_decision", resourceType = "agent_execution", module = "agent", category = "operation", risk = "high")
    public Result<Void> decide(@PathVariable Long id, @RequestBody Map<String, Object> req) {
        String decision = (String) req.get("decision");
        String reason   = (String) req.get("reason");
        var cu = cn.chocwell.inpatient.common.web.CurrentUserHolder.get();
        Long uid  = cu == null ? null : cu.getId();
        String un = cu == null ? null : cu.getDisplayName();
        executionService.decide(id, decision, uid, un, reason);
        return Result.ok();
    }

    @PostMapping("/executions/{id}/_cancel")
    @Operation(summary = "取消执行")
    @RequiresPermission("agent:manage")
    @AuditLog(action = "agent_execution_cancel", resourceType = "agent_execution", module = "agent", category = "operation", risk = "medium")
    public Result<Void> cancel(@PathVariable Long id) {
        executionService.cancel(id);
        return Result.ok();
    }

    @GetMapping("/patients/{patientId}/runs")
    @Operation(summary = "患者维度执行聚合")
    @RequiresPermission("agent:manage")
    public Result<List<PatientAgentRunDto>> patientRuns(@PathVariable Long patientId,
                                                        @RequestParam(defaultValue = "20") int limit) {
        return Result.ok(executionService.patientRuns(patientId, Math.min(200, limit)));
    }
}

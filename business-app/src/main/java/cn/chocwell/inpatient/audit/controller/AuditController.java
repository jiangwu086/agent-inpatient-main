package cn.chocwell.inpatient.audit.controller;

import cn.chocwell.inpatient.audit.dto.AuditLogDto;
import cn.chocwell.inpatient.audit.entity.AuditLogEntity;
import cn.chocwell.inpatient.audit.mapper.AuditLogMapper;
import cn.chocwell.inpatient.common.api.NotFoundException;
import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.util.PageHelper;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.io.PrintWriter;

@RestController
@RequestMapping("/api/v1/audit-logs")
@Tag(name = "审计日志")
public class AuditController {

    private final AuditLogMapper mapper;

    public AuditController(AuditLogMapper mapper) {
        this.mapper = mapper;
    }

    @GetMapping
    @Operation(summary = "审计日志分页")
    @RequiresPermission("audit:view")
    public Result<PageResult<AuditLogDto>> list(@RequestParam(defaultValue = "1") long page,
                                                @RequestParam(defaultValue = "20") long size,
                                                @RequestParam(required = false) String userName,
                                                @RequestParam(required = false) String action,
                                                @RequestParam(required = false) String resourceType,
                                                @RequestParam(required = false) String category,
                                                @RequestParam(required = false) Boolean highRisk,
                                                @RequestParam(required = false) String q) {
        QueryWrapper<AuditLogEntity> qw = new QueryWrapper<>();
        if (userName != null && !userName.isBlank()) qw.like("user_name", userName);
        if (action != null && !action.isBlank()) qw.eq("action", action);
        if (resourceType != null && !resourceType.isBlank()) qw.eq("resource_type", resourceType);
        if (category != null && !category.isBlank()) qw.eq("category", category);
        if (highRisk != null) qw.eq("high_risk", highRisk);
        if (q != null && !q.isBlank()) {
            qw.and(w -> w.like("action", q).or().like("user_name", q).or().like("resource_id", q));
        }
        qw.orderByDesc("occurred_at");
        Page<AuditLogEntity> p = new Page<>(page, Math.min(200, size));
        var res = mapper.selectAuditPage(p, qw);
        return Result.ok(PageHelper.from(res, this::toDto));
    }

    @GetMapping("/{id}")
    @Operation(summary = "审计日志详情")
    @RequiresPermission("audit:view")
    public Result<AuditLogDto> detail(@PathVariable Long id) {
        AuditLogEntity e = mapper.selectById(id);
        if (e == null) throw new NotFoundException("审计日志不存在");
        return Result.ok(toDto(e));
    }

    @PostMapping("/_export-csv")
    @Operation(summary = "导出审计日志 CSV")
    @RequiresPermission("audit:export")
    public void exportCsv(HttpServletResponse resp) throws IOException {
        resp.setContentType("text/csv;charset=UTF-8");
        resp.setHeader("Content-Disposition", "attachment; filename=audit-logs.csv");
        PrintWriter w = resp.getWriter();
        w.println("id,occurredAt,userName,action,resourceType,resourceId,result,category,highRisk,ip");
        // 简化导出最近 1000 条
        QueryWrapper<AuditLogEntity> qw = new QueryWrapper<>();
        qw.orderByDesc("occurred_at").last("LIMIT 1000");
        for (AuditLogEntity e : mapper.selectList(qw)) {
            w.printf("%d,%s,%s,%s,%s,%s,%s,%s,%s,%s%n",
                    e.getId(),
                    e.getOccurredAt(),
                    safe(e.getUserName()), safe(e.getAction()), safe(e.getResourceType()),
                    safe(e.getResourceId()), safe(e.getResult()), safe(e.getCategory()),
                    e.getHighRisk(), safe(e.getUserIp()));
        }
        w.flush();
    }

    private String safe(String s) {
        if (s == null) return "";
        return s.replace(",", " ").replace("\n", " ");
    }

    private AuditLogDto toDto(AuditLogEntity e) {
        AuditLogDto d = new AuditLogDto();
        d.setId(e.getId());
        d.setOccurredAt(e.getOccurredAt());
        d.setUserName(e.getUserName());
        d.setAction(e.getAction());
        d.setResourceType(e.getResourceType());
        d.setResourceId(e.getResourceId());
        d.setResult(e.getResult());
        d.setDetail(e.getDetailJson());
        d.setCategory(e.getCategory());
        d.setHighRisk(e.getHighRisk());
        d.setIp(e.getUserIp());
        d.setUserAgent(e.getUserAgent());
        d.setSessionId(e.getSessionId());
        d.setTraceId(e.getTraceId());
        d.setDurationMs(e.getDurationMs());
        d.setErrorMessage(e.getErrorMessage());
        return d;
    }
}

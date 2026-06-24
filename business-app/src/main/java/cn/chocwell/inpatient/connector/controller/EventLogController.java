package cn.chocwell.inpatient.connector.controller;

import cn.chocwell.inpatient.common.api.PageResult;
import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import cn.chocwell.inpatient.connector.mapper.ConnectorEventLogMapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.Map;

/**
 * 全局事件日志浏览（跨 connector）。每个 connector 自己的 events 仍走原 ConnectorController。
 */
@RestController
@RequestMapping("/api/v1/connector/events")
@Tag(name = "Connector · 全局事件日志")
public class EventLogController {
    private final ConnectorEventLogMapper mapper;

    public EventLogController(ConnectorEventLogMapper mapper) { this.mapper = mapper; }

    @GetMapping
    @Operation(summary = "跨 Connector 事件日志（按 level / event_type / 关键词 / 时间 筛）")
    @RequiresPermission("connector:manage")
    public Result<PageResult<Map<String, Object>>> list(
            @RequestParam(required = false) Long connectorId,
            @RequestParam(required = false) String level,
            @RequestParam(required = false) String eventType,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime to,
            @RequestParam(defaultValue = "1") long page,
            @RequestParam(defaultValue = "30") long size) {
        Page<Map<String, Object>> p = new Page<>(page, Math.min(200, size));
        var res = mapper.selectGlobalEventPage(p, connectorId, level, eventType, q, from, to);
        return Result.ok(PageResult.of(res.getRecords(), res.getTotal(), res.getCurrent(), res.getSize()));
    }
}

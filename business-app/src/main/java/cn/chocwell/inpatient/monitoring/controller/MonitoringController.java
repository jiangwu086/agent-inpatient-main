package cn.chocwell.inpatient.monitoring.controller;

import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import cn.chocwell.inpatient.monitoring.service.ConnectorRateService;
import cn.chocwell.inpatient.monitoring.service.MonitoringService;
import cn.chocwell.inpatient.settings.service.ClusterNodeService;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/monitoring")
@Tag(name = "管理后台 · 监控")
public class MonitoringController {

    private final MonitoringService monitoringService;
    private final ConnectorRateService connectorRateService;
    private final ClusterNodeService clusterService;
    private final ObjectMapper om;

    public MonitoringController(MonitoringService monitoringService,
                                ConnectorRateService connectorRateService,
                                ClusterNodeService clusterService,
                                ObjectMapper om) {
        this.monitoringService = monitoringService;
        this.connectorRateService = connectorRateService;
        this.clusterService = clusterService;
        this.om = om;
    }

    @GetMapping("/snapshot")
    @Operation(summary = "监控综合快照")
    @RequiresPermission("system:monitor_view")
    public Result<Map<String, Object>> snapshot() {
        return Result.ok(monitoringService.snapshot());
    }

    @GetMapping("/metrics")
    @RequiresPermission("system:monitor_view")
    public Result<Map<String, Object>> metric(@RequestParam String metric,
                                              @RequestParam(name = "from", required = false) Long from,
                                              @RequestParam(name = "to", required = false) Long to) {
        return Result.ok(monitoringService.metric(metric, from, to));
    }

    @GetMapping("/connector-rates")
    @RequiresPermission("system:monitor_view")
    public Result<List<Map<String, Object>>> connectorRates() {
        return Result.ok(connectorRateService.rates());
    }

    @GetMapping("/cluster")
    @RequiresPermission("system:monitor_view")
    public Result<List<Map<String, Object>>> cluster() {
        return Result.ok(clusterService.list());
    }

    /** 集群节点心跳接收。白名单豁免 auth。 */
    @PostMapping("/heartbeat")
    public Result<Map<String, Object>> heartbeat(@RequestBody Map<String, Object> body) {
        String host = (String) body.get("host");
        String ip = (String) body.get("ip");
        String role = (String) body.get("role");
        String version = (String) body.get("appVersion");
        Object meta = body.get("metadata");
        String metaJson = null;
        if (meta != null) {
            try {
                metaJson = om.writeValueAsString(meta);
            } catch (Exception ignored) {
                metaJson = meta.toString();
            }
        }
        if (host == null || role == null) {
            return Result.error(cn.chocwell.inpatient.common.api.ErrorCode.VALIDATION, "host / role 必填");
        }
        var node = clusterService.heartbeat(host, ip, role, version, metaJson);
        return Result.ok(Map.of("id", node.getId(), "status", node.getStatus()));
    }
}

package cn.chocwell.inpatient.monitoring.service;

import cn.chocwell.inpatient.settings.service.AlertService;
import cn.chocwell.inpatient.settings.service.ClusterNodeService;
import org.springframework.stereotype.Service;

import java.time.OffsetDateTime;
import java.util.*;

/**
 * 监控数据聚合。B6 占位响应（结构对齐前端 MonitoringData），B7 真接 Prometheus / Redis / PG。
 */
@Service
public class MonitoringService {

    private final AlertService alertService;
    private final ClusterNodeService clusterService;

    public MonitoringService(AlertService alertService, ClusterNodeService clusterService) {
        this.alertService = alertService;
        this.clusterService = clusterService;
    }

    public Map<String, Object> snapshot() {
        Map<String, Object> root = new LinkedHashMap<>();
        root.put("generatedAt", OffsetDateTime.now().toString());

        Map<String, Long> levelCounts = alertService.activeCountByLevel();
        long activeAlerts = levelCounts.values().stream().mapToLong(Long::longValue).sum();
        String overall = levelCounts.getOrDefault("critical", 0L) > 0 ? "critical"
                : levelCounts.getOrDefault("warning", 0L) > 0 ? "warning" : "healthy";

        Map<String, Object> kpi = new LinkedHashMap<>();
        kpi.put("overallStatus", overall);
        kpi.put("activeAlerts", activeAlerts);
        kpi.put("onlineUsers", 0);
        kpi.put("agentQps", 0);
        root.put("kpi", kpi);

        root.put("system", placeholderSystem());
        root.put("businessApp", placeholderBusinessApp());
        root.put("aiEngine", placeholderAiEngine());
        root.put("database", placeholderDatabase());
        root.put("redis", placeholderRedis());
        root.put("alerts", alertService.activeForMonitoring(20));
        return root;
    }

    public Map<String, Object> metric(String metric, Long fromMs, Long toMs) {
        // 占位：返回空 series，B7 接 Prometheus
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("metric", metric);
        m.put("from", fromMs);
        m.put("to", toMs);
        m.put("series", List.of());
        return m;
    }

    private Map<String, Object> series(double current, double threshold, String unit) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("current", current);
        m.put("threshold", threshold);
        m.put("unit", unit);
        m.put("series", List.of());
        return m;
    }

    private Map<String, Object> placeholderSystem() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("cpu", series(0, 80, "%"));
        m.put("memory", series(0, 80, "%"));
        m.put("disk", series(0, 80, "%"));
        m.put("netIn", series(0, 0, "MB/s"));
        m.put("netOut", series(0, 0, "MB/s"));
        return m;
    }

    private Map<String, Object> placeholderBusinessApp() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("instances", 1);
        m.put("jvmHeapMb", series(0, 0, "MB"));
        m.put("gcPerMin", series(0, 0, "次/分钟"));
        m.put("httpQps", series(0, 0, "qps"));
        m.put("errorRate", series(0, 1, "%"));
        m.put("p95LatencyMs", series(0, 500, "ms"));
        m.put("threadPools", List.of());
        return m;
    }

    private Map<String, Object> placeholderAiEngine() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("instances", 1);
        m.put("qps", series(0, 0, "qps"));
        m.put("avgLatencyMs", series(0, 800, "ms"));
        m.put("pydanticFailRate", series(0, 1, "%"));
        m.put("vllmQueueLen", series(0, 0, "请求"));
        m.put("tokenRate", series(0, 0, "tok/s"));
        m.put("gpuUsage", List.of());
        return m;
    }

    private Map<String, Object> placeholderDatabase() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("host", "postgres");
        m.put("pgVersion", "16");
        m.put("connections", series(0, 100, "conn"));
        m.put("tps", series(0, 0, "tps"));
        m.put("pgVectorQps", series(0, 0, "qps"));
        m.put("dbSizeGb", 0);
        m.put("walSizeGb", 0);
        m.put("cacheHitRatio", 0);
        m.put("slowQueriesTop5", List.of());
        return m;
    }

    private Map<String, Object> placeholderRedis() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("host", "redis");
        m.put("version", "7");
        m.put("hitRate", series(0, 0, "%"));
        m.put("memUsageGb", series(0, 0, "GB"));
        m.put("memTotalGb", 0);
        m.put("connections", 0);
        m.put("opsPerSec", 0);
        m.put("keysTotal", 0);
        m.put("evictedKeys24h", 0);
        m.put("expiredKeys24h", 0);
        return m;
    }
}

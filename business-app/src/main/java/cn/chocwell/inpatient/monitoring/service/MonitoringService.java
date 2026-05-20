package cn.chocwell.inpatient.monitoring.service;

import cn.chocwell.inpatient.settings.service.AlertService;
import cn.chocwell.inpatient.settings.service.ClusterNodeService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.*;

/**
 * 监控数据聚合。B7 实接 Prometheus（开发环境降级 mock）。
 */
@Service
public class MonitoringService {

    /** B7 PromQL 映射，可在 prom 中调整以适配现场。 */
    private static final Map<String, String> PROMQL = Map.ofEntries(
            Map.entry("cpu",            "100 - (avg by(instance) (rate(node_cpu_seconds_total{mode=\"idle\"}[1m])) * 100)"),
            Map.entry("memory",         "(1 - (node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes)) * 100"),
            Map.entry("disk",           "100 * (1 - node_filesystem_avail_bytes{mountpoint=\"/\"} / node_filesystem_size_bytes{mountpoint=\"/\"})"),
            Map.entry("net_in",         "rate(node_network_receive_bytes_total[1m]) / 1024 / 1024"),
            Map.entry("net_out",        "rate(node_network_transmit_bytes_total[1m]) / 1024 / 1024"),
            Map.entry("jvm_heap",       "jvm_memory_used_bytes{area=\"heap\"} / 1024 / 1024"),
            Map.entry("gc_per_min",     "rate(jvm_gc_pause_seconds_count[1m]) * 60"),
            Map.entry("http_qps",       "sum(rate(http_server_requests_seconds_count[1m]))"),
            Map.entry("error_rate",     "sum(rate(http_server_requests_seconds_count{outcome=\"SERVER_ERROR\"}[1m])) / sum(rate(http_server_requests_seconds_count[1m])) * 100"),
            Map.entry("p95_latency",    "histogram_quantile(0.95, sum(rate(http_server_requests_seconds_bucket[1m])) by (le)) * 1000"),
            Map.entry("ai_qps",         "sum(rate(ai_engine_requests_total[1m]))"),
            Map.entry("ai_latency_ms",  "histogram_quantile(0.95, sum(rate(ai_engine_request_duration_seconds_bucket[1m])) by (le)) * 1000"),
            Map.entry("vllm_queue",     "vllm_pending_requests"),
            Map.entry("token_rate",     "sum(rate(vllm_tokens_generated_total[1m]))"),
            Map.entry("pg_connections", "pg_stat_database_numbackends"),
            Map.entry("pg_tps",         "sum(rate(pg_stat_database_xact_commit[1m])) + sum(rate(pg_stat_database_xact_rollback[1m]))"),
            Map.entry("pg_cache_hit",   "sum(rate(pg_stat_database_blks_hit[1m])) / (sum(rate(pg_stat_database_blks_hit[1m])) + sum(rate(pg_stat_database_blks_read[1m]))) * 100"),
            Map.entry("redis_hit",      "rate(redis_keyspace_hits_total[1m]) / (rate(redis_keyspace_hits_total[1m]) + rate(redis_keyspace_misses_total[1m])) * 100"),
            Map.entry("redis_mem",      "redis_memory_used_bytes / 1024 / 1024 / 1024"),
            Map.entry("redis_ops",      "rate(redis_commands_processed_total[1m])")
    );

    private final AlertService alertService;
    private final ClusterNodeService clusterService;
    private final PrometheusClient prom;

    public MonitoringService(AlertService alertService,
                             ClusterNodeService clusterService,
                             @Autowired(required = false) PrometheusClient prom) {
        this.alertService = alertService;
        this.clusterService = clusterService;
        this.prom = prom;
    }

    public Map<String, Object> snapshot() {
        Map<String, Object> root = new LinkedHashMap<>();
        boolean promOk = prom != null && prom.isReachable();
        root.put("generatedAt", OffsetDateTime.now().toString());
        root.put("dataSource", promOk ? "prometheus" : "degraded");
        if (prom != null) root.put("prometheusUrl", prom.baseUrl());

        Map<String, Long> levelCounts = alertService.activeCountByLevel();
        long activeAlerts = levelCounts.values().stream().mapToLong(Long::longValue).sum();
        String overall = levelCounts.getOrDefault("critical", 0L) > 0 ? "critical"
                : levelCounts.getOrDefault("warning", 0L) > 0 ? "warning" : "healthy";

        Map<String, Object> kpi = new LinkedHashMap<>();
        kpi.put("overallStatus", overall);
        kpi.put("activeAlerts", activeAlerts);
        kpi.put("onlineUsers", 0);
        kpi.put("agentQps", instant("ai_qps", 0));
        root.put("kpi", kpi);

        root.put("system", systemBlock(promOk));
        root.put("businessApp", appBlock(promOk));
        root.put("aiEngine", aiBlock(promOk));
        root.put("database", dbBlock(promOk));
        root.put("redis", redisBlock(promOk));
        root.put("alerts", alertService.activeForMonitoring(20));
        return root;
    }

    public Map<String, Object> metric(String metric, Long fromMs, Long toMs) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("metric", metric);
        m.put("from", fromMs);
        m.put("to", toMs);
        String q = PROMQL.get(metric);
        m.put("promql", q);
        List<List<Object>> series = new ArrayList<>();
        if (q == null || prom == null) {
            m.put("status", "unknown_metric");
            m.put("series", series);
            return m;
        }
        Instant from = Instant.ofEpochMilli(fromMs != null ? fromMs : System.currentTimeMillis() - 3600_000L);
        Instant to = Instant.ofEpochMilli(toMs != null ? toMs : System.currentTimeMillis());
        long durSec = Math.max(60, to.getEpochSecond() - from.getEpochSecond());
        int step = (int) Math.max(15, durSec / 200);
        var pts = prom.queryRange(q, from, to, step);
        if (pts.isEmpty()) {
            m.put("status", "degraded");
        } else {
            m.put("status", "ok");
            for (double[] pt : pts) {
                series.add(List.of((long)(pt[0]*1000), pt[1]));
            }
        }
        m.put("series", series);
        return m;
    }

    private double instant(String key, double def) {
        String q = PROMQL.get(key);
        if (q == null || prom == null) return def;
        Double v = prom.query(q);
        return v == null ? def : v;
    }

    private Map<String, Object> series(double current, double threshold, String unit) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("current", current);
        m.put("threshold", threshold);
        m.put("unit", unit);
        m.put("series", List.of());
        return m;
    }

    private Map<String, Object> systemBlock(boolean ok) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("cpu",     series(instant("cpu", 0), 80, "%"));
        m.put("memory",  series(instant("memory", 0), 80, "%"));
        m.put("disk",    series(instant("disk", 0), 80, "%"));
        m.put("netIn",   series(instant("net_in", 0), 0, "MB/s"));
        m.put("netOut",  series(instant("net_out", 0), 0, "MB/s"));
        return m;
    }

    private Map<String, Object> appBlock(boolean ok) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("instances", 1);
        m.put("jvmHeapMb",    series(instant("jvm_heap", 0), 0, "MB"));
        m.put("gcPerMin",     series(instant("gc_per_min", 0), 0, "次/分钟"));
        m.put("httpQps",      series(instant("http_qps", 0), 0, "qps"));
        m.put("errorRate",    series(instant("error_rate", 0), 1, "%"));
        m.put("p95LatencyMs", series(instant("p95_latency", 0), 500, "ms"));
        m.put("threadPools", List.of());
        return m;
    }

    private Map<String, Object> aiBlock(boolean ok) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("instances", 1);
        m.put("qps",              series(instant("ai_qps", 0), 0, "qps"));
        m.put("avgLatencyMs",     series(instant("ai_latency_ms", 0), 800, "ms"));
        m.put("pydanticFailRate", series(0, 1, "%"));
        m.put("vllmQueueLen",     series(instant("vllm_queue", 0), 0, "请求"));
        m.put("tokenRate",        series(instant("token_rate", 0), 0, "tok/s"));
        m.put("gpuUsage", List.of());
        return m;
    }

    private Map<String, Object> dbBlock(boolean ok) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("host", "postgres");
        m.put("pgVersion", "16");
        m.put("connections", series(instant("pg_connections", 0), 100, "conn"));
        m.put("tps",         series(instant("pg_tps", 0), 0, "tps"));
        m.put("pgVectorQps", series(0, 0, "qps"));
        m.put("dbSizeGb", 0);
        m.put("walSizeGb", 0);
        m.put("cacheHitRatio", instant("pg_cache_hit", 0));
        m.put("slowQueriesTop5", List.of());
        return m;
    }

    private Map<String, Object> redisBlock(boolean ok) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("host", "redis");
        m.put("version", "7");
        m.put("hitRate", series(instant("redis_hit", 0), 0, "%"));
        m.put("memUsageGb", series(instant("redis_mem", 0), 0, "GB"));
        m.put("memTotalGb", 0);
        m.put("connections", 0);
        m.put("opsPerSec", instant("redis_ops", 0));
        m.put("keysTotal", 0);
        m.put("evictedKeys24h", 0);
        m.put("expiredKeys24h", 0);
        return m;
    }

    /** 暴露给测试用的常量 */
    public static Map<String, String> getPromqlMap() {
        return PROMQL;
    }
}

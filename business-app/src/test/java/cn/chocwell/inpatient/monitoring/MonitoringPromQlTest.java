package cn.chocwell.inpatient.monitoring;

import cn.chocwell.inpatient.monitoring.service.MonitoringService;
import org.junit.jupiter.api.Test;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class MonitoringPromQlTest {

    @Test
    void promqlMapContainsRequiredMetrics() {
        Map<String, String> m = MonitoringService.getPromqlMap();
        // 基础节点指标
        assertTrue(m.containsKey("cpu"));
        assertTrue(m.containsKey("memory"));
        assertTrue(m.containsKey("disk"));
        // JVM
        assertTrue(m.containsKey("jvm_heap"));
        assertTrue(m.containsKey("http_qps"));
        assertTrue(m.containsKey("p95_latency"));
        // AI engine
        assertTrue(m.containsKey("ai_qps"));
        assertTrue(m.containsKey("vllm_queue"));
        // DB / Redis
        assertTrue(m.containsKey("pg_connections"));
        assertTrue(m.containsKey("redis_hit"));
    }

    @Test
    void promqlExpressionsLookValid() {
        Map<String, String> m = MonitoringService.getPromqlMap();
        for (Map.Entry<String, String> e : m.entrySet()) {
            assertNotNull(e.getValue(), "metric " + e.getKey() + " missing PromQL");
            assertFalse(e.getValue().isBlank(), "metric " + e.getKey() + " has empty PromQL");
        }
        // CPU 用 1 - idle 模式
        assertTrue(m.get("cpu").contains("node_cpu_seconds_total"));
        // p95 用 histogram_quantile
        assertTrue(m.get("p95_latency").contains("histogram_quantile"));
    }
}

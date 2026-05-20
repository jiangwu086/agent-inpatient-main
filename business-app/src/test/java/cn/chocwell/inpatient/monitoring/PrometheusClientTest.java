package cn.chocwell.inpatient.monitoring;

import cn.chocwell.inpatient.monitoring.service.PrometheusClient;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class PrometheusClientTest {

    /** 不可达地址应快速降级返回 null / empty 而不抛异常。 */
    @Test
    void queryReturnsNullWhenPrometheusUnreachable() {
        PrometheusClient c = new PrometheusClient(new ObjectMapper(), "http://127.0.0.1:65530", 200);
        Double v = c.query("up");
        assertNull(v);
    }

    @Test
    void queryRangeReturnsEmptyWhenPrometheusUnreachable() {
        PrometheusClient c = new PrometheusClient(new ObjectMapper(), "http://127.0.0.1:65531", 200);
        List<double[]> r = c.queryRange("up", Instant.now().minusSeconds(60), Instant.now(), 15);
        assertNotNull(r);
        assertTrue(r.isEmpty());
    }

    @Test
    void isReachableFalseWhenDown() {
        PrometheusClient c = new PrometheusClient(new ObjectMapper(), "http://127.0.0.1:65532", 200);
        assertFalse(c.isReachable());
    }

    @Test
    void baseUrlExposed() {
        PrometheusClient c = new PrometheusClient(new ObjectMapper(), "http://prom.example:9090", 200);
        assertEquals("http://prom.example:9090", c.baseUrl());
    }
}

package cn.chocwell.inpatient.monitoring.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.util.UriComponentsBuilder;

import java.net.URI;
import java.time.Instant;
import java.util.*;

/**
 * Prometheus HTTP API 客户端（query / query_range）。
 *
 * <p>开发环境若 Prometheus 不可达则降级 - upstream 返 status="degraded"。
 */
@Component
public class PrometheusClient {
    private static final Logger log = LoggerFactory.getLogger(PrometheusClient.class);

    private final RestTemplate http;
    private final ObjectMapper om;
    private final String baseUrl;
    private final int timeoutMs;

    public PrometheusClient(ObjectMapper om,
                            @Value("${chocwell.prometheus.url:http://prometheus:9090}") String baseUrl,
                            @Value("${chocwell.prometheus.timeout-ms:3000}") int timeoutMs) {
        this.om = om;
        this.baseUrl = baseUrl;
        this.timeoutMs = timeoutMs;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(timeoutMs);
        factory.setReadTimeout(timeoutMs);
        this.http = new RestTemplate(factory);
    }

    public String baseUrl() { return baseUrl; }

    /** 即时查询。返回首个 result 的 value (Double)；失败返回 null。 */
    public Double query(String promql) {
        try {
            URI uri = UriComponentsBuilder.fromHttpUrl(baseUrl + "/api/v1/query")
                    .queryParam("query", promql)
                    .build().encode().toUri();
            String body = http.getForObject(uri, String.class);
            JsonNode root = om.readTree(body);
            JsonNode arr = root.path("data").path("result");
            if (arr.isArray() && !arr.isEmpty()) {
                JsonNode val = arr.get(0).path("value");
                if (val.isArray() && val.size() >= 2) {
                    return Double.parseDouble(val.get(1).asText());
                }
            }
        } catch (Exception e) {
            log.debug("[prom] query failed: {} - {}", promql, e.getMessage());
        }
        return null;
    }

    /** 范围查询，返回 [(ts, val), ...] 列表（首个 series）。失败返回空 list。 */
    public List<double[]> queryRange(String promql, Instant from, Instant to, int stepSec) {
        List<double[]> out = new ArrayList<>();
        try {
            URI uri = UriComponentsBuilder.fromHttpUrl(baseUrl + "/api/v1/query_range")
                    .queryParam("query", promql)
                    .queryParam("start", from.getEpochSecond())
                    .queryParam("end", to.getEpochSecond())
                    .queryParam("step", stepSec)
                    .build().encode().toUri();
            String body = http.getForObject(uri, String.class);
            JsonNode root = om.readTree(body);
            JsonNode arr = root.path("data").path("result");
            if (arr.isArray() && !arr.isEmpty()) {
                JsonNode vals = arr.get(0).path("values");
                if (vals.isArray()) {
                    for (JsonNode pair : vals) {
                        if (pair.isArray() && pair.size() >= 2) {
                            out.add(new double[] {
                                    pair.get(0).asDouble(),
                                    Double.parseDouble(pair.get(1).asText())
                            });
                        }
                    }
                }
            }
        } catch (Exception e) {
            log.debug("[prom] range failed: {} - {}", promql, e.getMessage());
        }
        return out;
    }

    /** 检查 Prometheus 可达 */
    public boolean isReachable() {
        try {
            URI uri = URI.create(baseUrl + "/-/ready");
            String r = http.getForObject(uri, String.class);
            return r != null;
        } catch (Exception e) {
            return false;
        }
    }
}

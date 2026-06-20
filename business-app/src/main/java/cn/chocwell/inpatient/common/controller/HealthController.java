package cn.chocwell.inpatient.common.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.Map;

@RestController
public class HealthController {

    /** k8s / docker / 简易 probe 默认路径。无需 token，不查 DB / Redis。 */
    @GetMapping("/healthz")
    public Map<String, Object> healthRoot() {
        return ok();
    }

    /** 兼容前端 / 旧调用方：/api/healthz */
    @GetMapping("/api/healthz")
    public Map<String, Object> healthApi() {
        return ok();
    }

    @GetMapping("/api/hello")
    public Map<String, Object> hello() {
        return ok();
    }

    private static Map<String, Object> ok() {
        return Map.of(
                "service", "business-app",
                "status", "ok",
                "timestamp", Instant.now().toString()
        );
    }
}

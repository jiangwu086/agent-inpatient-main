package cn.chocwell.inpatient.common.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class HealthController {

    @GetMapping("/healthz")
    public Map<String, Object> health() {
        return Map.of(
                "service", "business-app",
                "status", "ok",
                "timestamp", Instant.now().toString()
        );
    }

    @GetMapping("/hello")
    public Map<String, Object> hello() {
        return Map.of(
                "service", "business-app",
                "status", "ok",
                "timestamp", Instant.now().toString()
        );
    }
}

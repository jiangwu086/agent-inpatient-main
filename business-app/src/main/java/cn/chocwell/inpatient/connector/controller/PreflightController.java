package cn.chocwell.inpatient.connector.controller;

import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.connector.runtime.ConnectorPreflight;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/connector/_preflight")
@Tag(name = "Connector · 前置体检")
public class PreflightController {
    private final ConnectorPreflight preflight;

    public PreflightController(ConnectorPreflight preflight) { this.preflight = preflight; }

    @GetMapping
    @Operation(summary = "返回启动期体检结果（vault key / 驱动等）")
    public Result<List<ConnectorPreflight.Issue>> issues() {
        return Result.ok(preflight.getIssues());
    }
}

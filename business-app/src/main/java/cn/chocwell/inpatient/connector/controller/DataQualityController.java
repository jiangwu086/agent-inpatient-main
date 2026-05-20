package cn.chocwell.inpatient.connector.controller;

import cn.chocwell.inpatient.common.api.Result;
import cn.chocwell.inpatient.common.web.RequiresPermission;
import cn.chocwell.inpatient.connector.dto.DataQualitySummaryDto;
import cn.chocwell.inpatient.connector.service.DataQualityService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/connector/data-quality")
@Tag(name = "Connector · Data Quality")
public class DataQualityController {
    private final DataQualityService service;

    public DataQualityController(DataQualityService service) {
        this.service = service;
    }

    @GetMapping("/summary")
    @Operation(summary = "数据质量汇总")
    @RequiresPermission("connector:manage")
    public Result<DataQualitySummaryDto> summary() {
        return Result.ok(service.summary());
    }

    @GetMapping("/coverage")
    @Operation(summary = "各数据源覆盖率")
    @RequiresPermission("connector:manage")
    public Result<List<DataQualitySummaryDto.SourceQuality>> coverage() {
        return Result.ok(service.coverage());
    }

    @GetMapping("/anomalies")
    @Operation(summary = "异常字段 Top")
    @RequiresPermission("connector:manage")
    public Result<List<DataQualitySummaryDto.IssueField>> anomalies() {
        return Result.ok(service.anomalies());
    }
}

package cn.chocwell.inpatient.workbench.dto;

import lombok.Data;

import java.util.List;
import java.util.Map;

@Data
public class DashboardSummaryDto {
    private Long pendingReviewCount;
    private Long pendingMonitoringCount;
    private Long pendingDoubleCheckCount;
    private Long todayCompletedCount;
    private List<Map<String, Object>> weeklyChart;
}

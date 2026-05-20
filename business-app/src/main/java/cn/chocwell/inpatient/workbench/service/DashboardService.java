package cn.chocwell.inpatient.workbench.service;

import cn.chocwell.inpatient.workbench.dto.DashboardSummaryDto;
import cn.chocwell.inpatient.workbench.mapper.DashboardMapper;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@Service
public class DashboardService {

    private final DashboardMapper mapper;

    public DashboardService(DashboardMapper mapper) {
        this.mapper = mapper;
    }

    public DashboardSummaryDto summary(Long deptId) {
        Map<String, Object> row = mapper.selectSummary(deptId, null, null);
        DashboardSummaryDto d = new DashboardSummaryDto();
        if (row != null) {
            d.setPendingReviewCount(asLong(row.get("pendingReviewCount")));
            d.setPendingMonitoringCount(asLong(row.get("pendingMonitoringCount")));
            d.setPendingDoubleCheckCount(asLong(row.get("pendingDoubleCheckCount")));
            d.setTodayCompletedCount(asLong(row.get("todayCompletedCount")));
        }
        LocalDate to = LocalDate.now();
        LocalDate from = to.minusDays(6);
        List<Map<String, Object>> chart = mapper.selectWeeklyChart(deptId, from, to);
        d.setWeeklyChart(chart);
        return d;
    }

    private static Long asLong(Object o) {
        return o == null ? 0L : ((Number) o).longValue();
    }
}

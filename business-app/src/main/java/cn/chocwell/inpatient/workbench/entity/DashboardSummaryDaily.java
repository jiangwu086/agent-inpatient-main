package cn.chocwell.inpatient.workbench.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDate;
import java.time.OffsetDateTime;

@Data
@TableName("wb_dashboard_summary_daily")
public class DashboardSummaryDaily {
    private Long deptId;
    private LocalDate date;
    private Integer totalReview;
    private Integer totalIntercepted;
    private Integer totalAmend;
    private Integer totalReject;
    private Integer totalApprove;
    private Integer totalMonitoring;
    private Integer totalAdr;
    private Integer totalDischargeEdu;
    private Long tokenCostCents;
    private Long orgId;
    private OffsetDateTime updatedAt;
}

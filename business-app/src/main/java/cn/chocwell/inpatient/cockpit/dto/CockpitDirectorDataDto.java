package cn.chocwell.inpatient.cockpit.dto;

import lombok.Data;

import java.util.List;

/**
 * 驾驶舱 · 主任视图。对齐前端 CockpitDirectorData（frontend/src/types/index.ts L1471）。
 */
@Data
public class CockpitDirectorDataDto {
    private String hospital;
    private String department;
    private String asOf;

    private Workload workload;
    private TodayBilling todayBilling;
    private Intervention intervention;
    private Antibiotics antibiotics;
    private Agents agents;
    private List<PharmacistRow> pharmacists;
    private Quality quality;

    // 信息密度扩展字段
    private TodayReview todayReview;
    private List<TodayAgentByType> todayAgentByType;
    private TodaySpecialAbApproval todaySpecialAbApproval;
    private List<TodayTdm> todayTdm;
    private TodayCriticalValue todayCriticalValue;
    private TodayAdr todayAdr;
    private MonthRxReview monthRxReview;
    private List<MonthSpecialReview> monthSpecialReviews;
    private List<MonthInterventionBreakdown> monthInterventionBreakdown;
    private CriticalRespTrend criticalRespTrend;
    private List<SevereAdrTimeline> severeAdrTimeline;
    private List<HighAlertSupervision> highAlertSupervision;
    private List<AgentDetail> agentDetail;
    private List<PromptCanary> promptCanary;
    private List<SkillTopItem> skillTop;
    private List<OnlinePharmacist> onlinePharmacists;
    private List<WeekSchedule> weekSchedule;

    @Data public static class Workload {
        private long todayReview; private long monthReview;
        private long todayRound; private long monthRound;
        private long todayConsult; private long monthConsult;
        private long todayEducation; private long monthEducation;
    }
    @Data public static class TodayBilling {
        private long chargedCount;
        private long receivableCount;
        private long failedCount;
    }
    @Data public static class Intervention {
        private long monthCount;
        private double acceptRate;
        private long highRiskBlocked;
        private long savedCostYuan;
    }
    @Data public static class Antibiotics {
        private double monthDddTotal;
        private double intensity;
        private double restrictedRatio;
        private List<Double> trend7d;
    }
    @Data public static class Agents {
        private long monthCalls;
        private double overallAcceptRate;
        private List<AgentTopRow> top5;
    }
    @Data public static class AgentTopRow {
        private String name;
        private long calls;
        private double acceptRate;
    }
    @Data public static class PharmacistRow {
        private String name;
        private String dept;
        private long monthWorkload;
        private double acceptRate;
    }
    @Data public static class Quality {
        private long irrationalRx;
        private long adrReports;
        private double criticalValueAvgMin;
    }

    @Data public static class TodayReview {
        private long total;
        private long intercepted;
        private double interceptRate;
        private List<ByRiskRow> byRisk;
        private double deltaPct;
    }
    @Data public static class ByRiskRow {
        private String level;
        private long count;
    }
    @Data public static class TodayAgentByType {
        private String type;
        private long calls;
        private long accepted;
        private long rejected;
        private double acceptRate;
    }
    @Data public static class TodaySpecialAbApproval {
        private long pending;
        private long approved;
        private long rejected;
        private long slaTimeout;
        private double avgRespMin;
    }
    @Data public static class TodayTdm {
        private String drug;
        private long samples;
        private long abnormal;
        private String avgConc;
    }
    @Data public static class TodayCriticalValue {
        private long lab;
        private long pharm;
        private double avgRespMin;
        private long timeout;
    }
    @Data public static class TodayAdr {
        private long spontaneous;
        private long aiDetected;
        private long severe;
        private long handled;
    }
    @Data public static class MonthRxReview {
        private long total;
        private double rationalRate;
        private List<TypedCount> irrationalTop3;
    }
    @Data public static class TypedCount {
        private String type;
        private long count;
    }
    @Data public static class MonthSpecialReview {
        private String name;
        private long target;
        private long done;
        private double irregularRate;
    }
    @Data public static class MonthInterventionBreakdown {
        private String category;
        private long count;
        private long accepted;
    }
    @Data public static class CriticalRespTrend {
        private List<String> dates;
        private List<Double> p50;
        private List<Double> p95;
        private List<Long> timeouts;
    }
    @Data public static class SevereAdrTimeline {
        private String date;
        private String patient;
        private String drug;
        private Integer grade;
        private String outcome;
    }
    @Data public static class HighAlertSupervision {
        private String drug;
        private long uses;
        private long abnormal;
    }
    @Data public static class AgentDetail {
        private String name;
        private long calls;
        private double acceptRate;
        private long p95Ms;
        private double errorRate;
        private String topError;
    }
    @Data public static class PromptCanary {
        private String agent;
        private String versionLabel;
        private double canaryPct;
        private double canaryAccept;
        private double mainAccept;
    }
    @Data public static class SkillTopItem {
        private String name;
        private long calls;
        private double errorRate;
    }
    @Data public static class OnlinePharmacist {
        private String name;
        private String dept;
        private String status;
        private long pending;
        private long todayDone;
    }
    @Data public static class WeekSchedule {
        private String pharmacist;
        private List<String> shifts;
    }
}

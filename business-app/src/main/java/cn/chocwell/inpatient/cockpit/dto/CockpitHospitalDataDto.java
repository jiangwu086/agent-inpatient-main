package cn.chocwell.inpatient.cockpit.dto;

import lombok.Data;

import java.util.List;

/**
 * 驾驶舱 · 院领导视图。对齐前端 CockpitHospitalData。
 */
@Data
public class CockpitHospitalDataDto {
    private String hospital;
    private String asOf;

    private Ops ops;
    private DrugSafety drugSafety;
    private AiValue aiValue;
    private SignoffKpi signoffKpi;
    private List<NameValue> departments;
    private Health health;
    private Compliance compliance;

    // 扩展
    private TodayExtra todayExtra;
    private Ops30dTrend ops30dTrend;
    private List<WardBedHeat> wardBedHeat;
    private DrugSafetyExt drugSafetyExt;
    private Finance finance;
    private AiValueExt aiValueExt;
    private ComplianceExt complianceExt;
    private List<ModuleSla> moduleSla;
    private List<SecurityEvent> securityEvents;
    private List<BenchmarkRow> benchmark;
    private List<MonthlyTrendRow> monthlyTrend;
    private List<ConnectorLag> connectorLag;

    @Data public static class Ops {
        private long inHouse;
        private long todayDischarge;
        private long todayAdmission;
        private double bedUseRate;
        private double avgLosDays;
        private long criticalCount;
    }
    @Data public static class DrugSafety {
        private long todayCriticalValue;
        private long todayAdr;
        private long highAlertUses;
        private double antibioticsDdd;
    }
    @Data public static class AiValue {
        private double monthSavedYuan;
        private double monthSavedHours;
        private long monthAgentCalls;
        private double systemSla;
    }
    @Data public static class SignoffKpi {
        private double monthBilledYuan;
        private List<Double> monthBilledTrendSpark;
        private double monthSignoffCompleteRate;
        private double monthHisWritebackSuccessRate;
        private long archivedEvidenceBundles;
    }
    @Data public static class NameValue {
        private String name;
        private double value;
    }
    @Data public static class Health {
        private List<ConnectorHealth> connectors;
        private double ingestRatePerHour;
        private List<Double> sla7d;
    }
    @Data public static class ConnectorHealth {
        private String code;
        private String name;
        private String status;
        private double rate;
    }
    @Data public static class Compliance {
        private LabeledTone insurance;
        private LabeledTone pricing;
        private LabeledTone grade3;
        private LabeledTone rxReview;
    }
    @Data public static class LabeledTone {
        private String label;
        private String value;
        private String tone;
    }

    @Data public static class TodayExtra {
        private long surgery;
        private long emergency;
        private long outpatient;
        private double drugTurnoverDays;
    }
    @Data public static class Ops30dTrend {
        private List<String> dates;
        private List<Long> admission;
        private List<Long> discharge;
        private List<Double> bedRate;
    }
    @Data public static class WardBedHeat {
        private String ward;
        private long total;
        private long used;
        private double rate;
        private String tone;
    }
    @Data public static class DrugSafetyExt {
        private double rxCompliance;
        private double abIntensity;
        private long monthAdrTotal;
        private long monthAdrSevere;
        private long monthAdrReported;
        private long highAlertStockWarn;
        private long narcoticStockWarn;
    }
    @Data public static class Finance {
        private double monthDrugRevenueWan;
        private double drugRatioPct;
        private double drugConsRatioPct;
        private double centralProcRatePct;
        private double yoyPct;
        private double stockTurnoverDays;
        private double expiringStockWan;
    }
    @Data public static class AiValueExt {
        private double ytdSavedWan;
        private double ytdSavedHours;
        private double overallAcceptRate;
        private List<NamePct> coverage;
    }
    @Data public static class NamePct {
        private String scene;
        private double pct;
    }
    @Data public static class ComplianceExt {
        private double rxReviewRate;
        private double abSpecialReviewRate;
        private double adrTimelyRate;
        private double drgUploadRate;
        private double smartAuditHit;
        private String himss;
        private double xinchuangProgress;
    }
    @Data public static class ModuleSla {
        private String name;
        private double sla;
        private String status;
    }
    @Data public static class SecurityEvent {
        private String type;
        private long count;
        private String tone;
    }
    @Data public static class BenchmarkRow {
        private String metric;
        private String ours;
        private String peer;
        private String rank;
        private String tone;
    }
    @Data public static class MonthlyTrendRow {
        private String metric;
        private String current;
        private String last;
        private double delta;
    }
    @Data public static class ConnectorLag {
        private String code;
        private long lagSec;
    }
}

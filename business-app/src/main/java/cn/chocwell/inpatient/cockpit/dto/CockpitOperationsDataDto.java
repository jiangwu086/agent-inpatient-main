package cn.chocwell.inpatient.cockpit.dto;

import lombok.Data;

import java.util.List;

/**
 * 驾驶舱 · 运营视图。对齐前端 CockpitOperationsData。
 */
@Data
public class CockpitOperationsDataDto {
    private String hospital;
    private String asOf;

    private CallTrend30d callTrend30d;
    private List<AgentAcceptRow> agentAccept;
    private List<SkillTopRow> skillTop;
    private Token token;
    private List<ModelDistRow> modelDist;
    private List<ConnectorSeries> connectors;
    private Alerts alerts;

    // 扩展
    private List<AllAgentRow> allAgents;
    private List<CanaryAgent> canaryAgents;
    private List<AnomalyAgent> anomalyAgents;
    private List<NewAgent> newAgents;
    private List<SkillTop20Row> skillTop20;
    private List<SkillAnomaly> skillAnomalies;
    private Rag rag;
    private Token30d token30d;
    private List<GpuRow> gpu;
    private ModelCost modelCost;
    private List<ConnectorStat> connectorStats;
    private DictMatch dictMatch;
    private List<AlertRow> alertList;
    private List<Sla30dRow> sla30d;
    private List<ExportTopRow> exportTop;
    private UserActivity userActivity;

    @Data public static class CallTrend30d {
        private List<String> dates;
        private List<AgentSeries> series;
    }
    @Data public static class AgentSeries {
        private String agent;
        private List<Long> values;
    }
    @Data public static class AgentAcceptRow {
        private String name;
        private double acceptRate;
        private long calls;
    }
    @Data public static class SkillTopRow {
        private String name;
        private long calls;
        private double errorRate;
    }
    @Data public static class Token {
        private long monthInput;
        private long monthOutput;
        private long dailyAvg;
        private List<Long> trend7d;
    }
    @Data public static class ModelDistRow {
        private String model;
        private double pct;
        private long calls;
    }
    @Data public static class ConnectorSeries {
        private String code;
        private String name;
        private double ratePerHour;
        private List<Long> series;
    }
    @Data public static class Alerts {
        private long p0;
        private long p1;
        private long p2;
    }
    @Data public static class AllAgentRow {
        private String name;
        private String type;
        private long calls7d;
        private double acceptRate;
        private double errorRate;
        private long p95Ms;
        private List<Long> spark;
        private String status;
    }
    @Data public static class CanaryAgent {
        private String agent;
        private String versionLabel;
        private double canaryPct;
        private double canaryAccept;
        private double mainAccept;
        private double delta;
    }
    @Data public static class AnomalyAgent {
        private String name;
        private double errorRate;
        private String msg;
    }
    @Data public static class NewAgent {
        private String name;
        private String pilotDept;
        private long daysLive;
        private double acceptRate;
    }
    @Data public static class SkillTop20Row {
        private String name;
        private String type;
        private long calls;
        private double errorRate;
        private long avgMs;
        private long avgToken;
    }
    @Data public static class SkillAnomaly {
        private String level;
        private String name;
        private String msg;
    }
    @Data public static class Rag {
        private double qps;
        private double avgScore;
        private List<QueryCount> topQueries;
        private List<NamedCount> topKbs;
    }
    @Data public static class QueryCount {
        private String query;
        private long count;
    }
    @Data public static class NamedCount {
        private String name;
        private long refs;
    }
    @Data public static class Token30d {
        private List<String> dates;
        private List<Long> input;
        private List<Long> output;
        private double monthBudgetWan;
        private double monthUsedPct;
    }
    @Data public static class GpuRow {
        private String name;
        private double util;
        private long queue;
        private long latencyMs;
    }
    @Data public static class ModelCost {
        private double monthCostWan;
        private double selfHostedSaveWan;
        private double perCallYuan;
    }
    @Data public static class ConnectorStat {
        private String code;
        private long totalIngested;
        private long errors;
        private double completeness;
    }
    @Data public static class DictMatch {
        private double matchRate;
        private long pendingManual;
        private List<FieldCount> topAbnormalFields;
    }
    @Data public static class FieldCount {
        private String field;
        private long count;
    }
    @Data public static class AlertRow {
        private String time;
        private String level;
        private String component;
        private String msg;
        private String handler;
    }
    @Data public static class Sla30dRow {
        private String component;
        private double sla;
    }
    @Data public static class ExportTopRow {
        private String user;
        private String role;
        private long exports;
        private long apiCalls;
    }
    @Data public static class UserActivity {
        private long online;
        private List<Long> dau7d;
        private long wau;
        private long mau;
        private List<TopActiveRow> topActive;
    }
    @Data public static class TopActiveRow {
        private String user;
        private String dept;
        private long workload;
    }
}

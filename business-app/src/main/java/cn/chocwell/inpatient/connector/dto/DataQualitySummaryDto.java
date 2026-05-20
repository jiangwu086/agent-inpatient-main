package cn.chocwell.inpatient.connector.dto;

import lombok.Data;

import java.util.List;

@Data
public class DataQualitySummaryDto {
    private Metric fieldCoverage;
    private Metric dictMatchRate;
    private Metric parseFailureRate;
    private Double rawStorageGb;
    private List<SourceQuality> sources;
    private List<IssueField> topIssueFields;

    @Data
    public static class Metric {
        private Double value;
        private Double trend;
        private Double baseline;
    }

    @Data
    public static class SourceQuality {
        private String code;
        private String name;
        private Double coverage;
        private Double matchRate;
        private Double parseRate;
        private Long todayCount;
        private String status;
    }

    @Data
    public static class IssueField {
        private String field;
        private Double value;
        private String reason;
    }
}

package cn.chocwell.inpatient.connector.dto;

import lombok.Data;

import java.time.OffsetDateTime;

@Data
public class MappingVersionDto {
    private Long id;
    private String version;
    private String changelog;
    private OffsetDateTime createdAt;
    private String createdBy;
    private String status;          // draft / testing / active / archived

    private FieldDiff fieldDiff;

    @Data
    public static class FieldDiff {
        private Integer added;
        private Integer modified;
        private Integer removed;
    }
}

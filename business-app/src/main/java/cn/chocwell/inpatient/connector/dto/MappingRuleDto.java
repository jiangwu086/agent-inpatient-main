package cn.chocwell.inpatient.connector.dto;

import lombok.Data;

import java.time.OffsetDateTime;

@Data
public class MappingRuleDto {
    private Long id;
    private String code;
    private Long connectorId;
    private String connectorName;
    private String resourceType;
    private String resourceLabel;
    private Integer version;
    private String currentVersion;
    private String status;
    private Double coverage;
    private Integer fieldCount;
    private Integer llmFieldCount;
    private Integer dictFieldCount;
    private Integer exprFieldCount;
    private Integer directFieldCount;
    private String ownerName;
    private OffsetDateTime lastModifiedAt;
    private OffsetDateTime createdAt;
    private String description;
    private Double testPassRate;
    private Long todayRunCount;
}

package cn.chocwell.inpatient.connector.dto;

import lombok.Data;

import java.time.OffsetDateTime;
import java.util.List;

/**
 * Connector 列表项。对齐前端 ConnectorItem 主要字段。
 */
@Data
public class ConnectorDto {
    private Long id;
    private String code;
    private String name;
    private String sourceType;       // db_pull / hl7_mllp / fhir_subscription / webhook / file_watch
    private String endpoint;
    private String status;
    private OffsetDateTime lastSyncAt;
    private Long todayEvents;
    private Double successRate;
    private String errorMessage;

    private String vendor;
    private String vendorType;
    private String vendorVersion;
    private String direction;
    private String ownerName;
    private OffsetDateTime createdAt;
    private String description;
    private List<String> resourceTypes;
    private String syncMode;
    private Integer syncIntervalSec;
}

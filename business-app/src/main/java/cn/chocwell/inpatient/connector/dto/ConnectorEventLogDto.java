package cn.chocwell.inpatient.connector.dto;

import lombok.Data;

import java.time.OffsetDateTime;

@Data
public class ConnectorEventLogDto {
    private Long id;
    private Long connectorId;
    private OffsetDateTime ts;
    private String level;          // info / warning / critical
    private String eventType;
    private String resourceType;
    private String resourceId;
    private String message;
    private String rawPayload;
}

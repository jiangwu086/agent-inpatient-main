package cn.chocwell.inpatient.connector.dto;

import lombok.Data;

import java.time.OffsetDateTime;

@Data
public class ImportTaskEventDto {
    private Long id;
    private Long taskId;
    private OffsetDateTime ts;
    private String level;
    private String message;
    private String rawPayload;
}

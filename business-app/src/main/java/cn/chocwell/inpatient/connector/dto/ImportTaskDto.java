package cn.chocwell.inpatient.connector.dto;

import lombok.Data;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;

@Data
public class ImportTaskDto {
    private Long id;
    private String name;
    private String source;
    private Long connectorId;
    private List<String> resourceTypes;
    private LocalDate rangeFrom;
    private LocalDate rangeTo;
    private String status;
    private Long total;
    private Long done;
    private Long failed;
    private OffsetDateTime startedAt;
    private OffsetDateTime finishedAt;
    private OffsetDateTime eta;
    private Double rateRowsPerSec;
    private Double progress;
    private String creatorName;
    private String description;
}

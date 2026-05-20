package cn.chocwell.inpatient.connector.dto;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.util.List;

@Data
public class MappingCreateRequest {
    private String code;
    @NotNull
    private Long connectorId;
    @NotNull
    private String targetResource;
    private String description;
    private String status;                // default draft
    private String changelog;             // 首版本 changelog
    private List<MappingFieldRuleDto> fields;
}

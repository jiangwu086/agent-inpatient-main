package cn.chocwell.inpatient.connector.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

import java.time.LocalDate;
import java.util.List;

@Data
public class ImportTaskCreateRequest {
    @NotBlank
    private String name;
    private String source;
    private Long connectorId;
    private List<String> resourceTypes;
    private LocalDate rangeFrom;
    private LocalDate rangeTo;
    private Long total;            // 预估总条数（可空，跑起来更新）
    private String description;
}

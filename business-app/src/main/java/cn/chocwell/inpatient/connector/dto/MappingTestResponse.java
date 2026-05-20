package cn.chocwell.inpatient.connector.dto;

import com.fasterxml.jackson.databind.JsonNode;
import lombok.Data;

import java.util.List;

@Data
public class MappingTestResponse {
    private Boolean ok;
    private JsonNode output;
    private Integer totalFields;
    private Integer mappedFields;
    private Integer missingRequired;
    private List<String> warnings;
    private List<String> errors;
    private Long durationMs;
}

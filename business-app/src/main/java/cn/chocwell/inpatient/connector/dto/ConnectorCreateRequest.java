package cn.chocwell.inpatient.connector.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

import java.util.List;

@Data
public class ConnectorCreateRequest {
    @NotBlank
    private String code;
    @NotBlank
    private String name;
    @NotBlank
    private String sourceType;       // db_pull / hl7_mllp / fhir_subscription / webhook / file_watch
    private String vendorType;       // his / lis / cis ...
    private String direction;        // pull / push / bidirectional
    private String vendorName;
    private String vendorVersion;
    private String endpoint;
    private String description;
    private String syncMode;
    private Integer syncIntervalSec;
    private List<String> resourceTypes;
    private ConnectorConfigDto config;
}

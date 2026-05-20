package cn.chocwell.inpatient.connector.dto;

import lombok.Data;

import java.util.List;

@Data
public class ConnectorUpdateRequest {
    private String name;
    private String sourceType;
    private String vendorType;
    private String direction;
    private String vendorName;
    private String vendorVersion;
    private String endpoint;
    private String description;
    private String status;
    private String syncMode;
    private Integer syncIntervalSec;
    private List<String> resourceTypes;
    private ConnectorConfigDto config;
}

package cn.chocwell.inpatient.iam.dto;

import lombok.Data;

import java.time.OffsetDateTime;
import java.util.List;

@Data
public class DeptDto {
    private Long id;
    private String code;
    private String name;
    private Long parentId;
    private String path;
    private String kind;
    private Integer level;
    private String hisCode;
    private String managerName;
    private String pharmacistInChargeName;
    private String phone;
    private String location;
    private Integer bedCount;
    private Integer staffCount;
    private Integer pharmacistCount;
    private Integer physicianCount;
    private String status;
    private List<Long> agentIds;
    private List<String> agentNames;
    private OffsetDateTime createdAt;
    private OffsetDateTime lastModifiedAt;
    private String source;
    private String sourceSystem;
    private String sourceId;
    private List<DeptDto> children;
}

package cn.chocwell.inpatient.iam.dto;

import lombok.Data;

@Data
public class PermissionDto {
    private String code;
    private String name;
    private String description;
    private String category;
    private String group;
    private String risk;
}

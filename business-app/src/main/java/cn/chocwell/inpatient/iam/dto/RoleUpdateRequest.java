package cn.chocwell.inpatient.iam.dto;

import lombok.Data;

import java.util.List;

@Data
public class RoleUpdateRequest {
    private String name;
    private String description;
    private String status;
    private Integer sortOrder;
    private List<String> permissions;
}

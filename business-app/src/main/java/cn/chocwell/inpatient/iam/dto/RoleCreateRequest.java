package cn.chocwell.inpatient.iam.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

import java.util.List;

@Data
public class RoleCreateRequest {
    @NotBlank
    private String code;
    @NotBlank
    private String name;
    private String description;
    private String status;
    private Integer sortOrder;
    private List<String> permissions;
}

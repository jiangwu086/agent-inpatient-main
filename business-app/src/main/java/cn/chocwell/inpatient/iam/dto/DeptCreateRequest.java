package cn.chocwell.inpatient.iam.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class DeptCreateRequest {
    @NotBlank
    private String code;
    @NotBlank
    private String name;
    private Long parentId;
    private String kind;
    private String hisCode;
    private Long managerUserId;
    private Long pharmacistInChargeUserId;
    private String phone;
    private String location;
    private Integer bedCount;
    private Integer sortOrder;
}

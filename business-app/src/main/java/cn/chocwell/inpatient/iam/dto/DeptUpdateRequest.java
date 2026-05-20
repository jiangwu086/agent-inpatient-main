package cn.chocwell.inpatient.iam.dto;

import lombok.Data;

@Data
public class DeptUpdateRequest {
    private String name;
    private String kind;
    private String hisCode;
    private Long managerUserId;
    private Long pharmacistInChargeUserId;
    private String phone;
    private String location;
    private Integer bedCount;
    private Integer sortOrder;
    private String status;
}

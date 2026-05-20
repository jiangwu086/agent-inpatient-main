package cn.chocwell.inpatient.iam.dto;

import lombok.Data;

import java.util.List;

@Data
public class UserUpdateRequest {
    private String displayName;
    private String title;
    private String gender;
    private String phone;
    private String email;
    private String avatarColor;
    private String status;
    private Long primaryDeptId;
    private List<Long> extraDeptIds;
    private List<String> roleIds;
    private String remark;
}

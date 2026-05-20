package cn.chocwell.inpatient.iam.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

import java.util.List;

@Data
public class UserCreateRequest {
    @NotBlank
    private String username;
    @NotBlank
    private String password;
    @NotBlank
    private String displayName;
    private String staffNo;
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

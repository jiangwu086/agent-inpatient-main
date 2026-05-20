package cn.chocwell.inpatient.iam.dto;

import lombok.Data;

@Data
public class UserProfileUpdateRequest {
    private String displayName;
    private String phone;
    private String email;
    private String avatarColor;
    private String officeLocation;
    private Integer birthYear;
    private String backupEmail;
    private String securityQuestion;
}

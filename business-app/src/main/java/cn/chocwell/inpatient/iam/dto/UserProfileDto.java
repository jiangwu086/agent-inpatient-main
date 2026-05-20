package cn.chocwell.inpatient.iam.dto;

import lombok.Data;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;

@Data
public class UserProfileDto {
    private Long id;
    private String staffNo;
    private String username;
    private String displayName;
    private String gender;
    private Integer birthYear;
    private String email;
    private String phone;
    private String officeLocation;
    private String avatarColor;
    private String primaryDeptName;
    private List<String> extraDeptNames;
    private String title;
    private List<Map<String, Object>> certificates;
    private OffsetDateTime joinedAt;
    private OffsetDateTime passwordChangedAt;
    private Boolean mfaEnabled;
    private String backupEmail;
    private String securityQuestion;
    private List<UserTokenDto> tokens;
    private List<UserSessionDto> sessions;
    private List<Map<String, Object>> bindings;
}

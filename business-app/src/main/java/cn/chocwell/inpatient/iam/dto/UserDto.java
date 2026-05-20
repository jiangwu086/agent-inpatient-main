package cn.chocwell.inpatient.iam.dto;

import lombok.Data;

import java.time.OffsetDateTime;
import java.util.List;

@Data
public class UserDto {
    private Long id;
    private String staffNo;
    private String username;
    private String displayName;
    private String title;
    private String gender;
    private String phone;
    private String email;
    private String avatarUrl;
    private String avatarColor;
    private String status;
    private Long primaryDeptId;
    private String primaryDeptName;
    private List<Long> extraDeptIds;
    private List<String> extraDeptNames;
    private List<String> roleIds;
    private List<String> roleNames;
    private List<String> permissions;
    private OffsetDateTime joinedAt;
    private OffsetDateTime lastLoginAt;
    private String lastLoginIp;
    private Boolean mustChangePassword;
    private Boolean mfaEnabled;
    private String remark;

    // 双源
    private String source;
    private String sourceSystem;
    private String sourceId;
    private OffsetDateTime syncedAt;
    private String syncVersion;
    private Boolean editableLocally;
}

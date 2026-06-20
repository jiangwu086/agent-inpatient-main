package cn.chocwell.inpatient.iam.dto;

import lombok.Data;

@Data
public class LoginResponse {
    private String accessToken;
    private String tokenType = "Bearer";
    private Long expiresIn;
    private String sessionId;
    private UserDto user;

    // MFA 中间步骤：第一步密码通过、需要 TOTP 第二步时返回。
    // 此时 accessToken / sessionId 都是 null，前端跳转到 MFA 输入页。
    private Boolean mfaRequired;
    private String  mfaSessionToken;   // 短期 token，5 分钟内带这个换 accessToken
}

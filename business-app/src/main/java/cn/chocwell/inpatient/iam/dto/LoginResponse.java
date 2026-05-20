package cn.chocwell.inpatient.iam.dto;

import lombok.Data;

@Data
public class LoginResponse {
    private String accessToken;
    private String tokenType = "Bearer";
    private Long expiresIn;
    private String sessionId;
    private UserDto user;
}

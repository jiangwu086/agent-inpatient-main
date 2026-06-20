package cn.chocwell.inpatient.iam.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class LoginRequest {
    @NotBlank
    private String username;
    @NotBlank
    private String password;
    /** 图形验证码 id（GET /auth/captcha 返回） */
    private String captchaId;
    /** 用户输入的验证码 */
    private String captcha;
}

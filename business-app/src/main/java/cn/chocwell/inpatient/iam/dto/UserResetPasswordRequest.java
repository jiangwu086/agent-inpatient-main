package cn.chocwell.inpatient.iam.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class UserResetPasswordRequest {
    @NotBlank
    private String newPassword;
    private Boolean mustChangePassword;
}

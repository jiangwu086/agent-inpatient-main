package cn.chocwell.inpatient.iam.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

import java.time.OffsetDateTime;
import java.util.List;

@Data
public class UserTokenCreateRequest {
    @NotBlank
    private String name;
    private List<String> scope;
    private OffsetDateTime expiresAt;
}

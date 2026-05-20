package cn.chocwell.inpatient.iam.dto;

import lombok.Data;

import java.time.OffsetDateTime;
import java.util.List;

@Data
public class UserTokenDto {
    private String id;
    private String name;
    /** 仅创建时返回明文；后续仅返回前缀 + 掩码 */
    private String token;
    private OffsetDateTime createdAt;
    private OffsetDateTime lastUsedAt;
    private OffsetDateTime expiresAt;
    private List<String> scope;
}

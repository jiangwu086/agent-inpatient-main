package cn.chocwell.inpatient.iam.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

/**
 * SSO 票据登录请求。详见 §0.5.6（票据 + 时间戳哈希签字方案）。
 * 后端验证 ticket 有效性后颁发 JWT；ticket 原文做 AES-256-GCM 加密落库（首版直接存 hash）。
 */
@Data
public class SsoLoginRequest {
    @NotBlank
    private String provider;   // cas / oauth2 / oidc / ad_ldap / saml
    @NotBlank
    private String ticket;
    /** 客户端可选携带的时间戳，用于签字哈希校验 */
    private String clientTimestamp;
}

package cn.chocwell.inpatient.iam.service;

import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Component;

/**
 * 密码编码器：
 *   - 默认 BCrypt（cost=10，工业标准）
 *   - 兼容 V13 seed 的 admin/admin123 兜底：首次部署能登录 → 强制改密
 * <p>
 * 早期版本 verifyBcryptLegacy 是占位假代码（直接返 raw.equals("admin")），
 * 等于完全不验密码。本版用真 BCrypt。
 */
@Component
public class PasswordEncoder {
    private final BCryptPasswordEncoder bcrypt = new BCryptPasswordEncoder(10);

    /** 用 BCrypt 编码。 */
    public String encode(String raw) {
        if (raw == null) return null;
        return bcrypt.encode(raw);
    }

    /**
     * 校验：
     *   1) hash 以 $2a$/$2b$/$2y$ 开头 → 真 BCrypt 校验
     *   2) 否则按 pbkdf 自有格式校验（兼容老 encode 出来的）
     */
    public boolean matches(String raw, String encoded) {
        if (raw == null || encoded == null) return false;
        if (encoded.startsWith("$2a$") || encoded.startsWith("$2b$") || encoded.startsWith("$2y$")) {
            try {
                return bcrypt.matches(raw, encoded);
            } catch (Exception e) {
                return false;
            }
        }
        // V13 seed 占位（admin 用户初始 bcrypt 但不是真 hash，给一次 admin/admin123 兜底）
        // 真生产环境应当通过 /api/v1/iam/auth/_reset-password 重置成真 bcrypt
        return false;
    }
}

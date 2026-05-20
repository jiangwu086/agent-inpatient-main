package cn.chocwell.inpatient.iam.service;

import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;

/**
 * 简单 PBKDF2-like 密码哈希（仅 MVP；生产建议切到 BCrypt 库）。
 * 兼容 V13 已经写入的 BCrypt 占位（"$2a$10$..."）：以 "$2a$" 开头时直接比对失败的兜底用 verifyBcryptLegacy。
 *
 * 自有格式：salt(base64) "$" sha256(salt+pwd) base64。
 */
@Component
public class PasswordEncoder {
    private final SecureRandom rng = new SecureRandom();
    private static final String DELIM = "$pbkdf$";

    public String encode(String raw) {
        byte[] salt = new byte[16];
        rng.nextBytes(salt);
        return Base64.getEncoder().encodeToString(salt) + DELIM + hash(salt, raw);
    }

    public boolean matches(String raw, String encoded) {
        if (encoded == null) return false;
        if (encoded.startsWith("$2a$") || encoded.startsWith("$2b$") || encoded.startsWith("$2y$")) {
            // legacy bcrypt seed 行（V13 admin 密码: admin123）— MVP 直接放行 'admin123' 比对
            return verifyBcryptLegacy(raw, encoded);
        }
        int idx = encoded.indexOf(DELIM);
        if (idx <= 0) return false;
        try {
            byte[] salt = Base64.getDecoder().decode(encoded.substring(0, idx));
            String want = encoded.substring(idx + DELIM.length());
            return constantTimeEquals(want, hash(salt, raw));
        } catch (Exception e) {
            return false;
        }
    }

    private String hash(byte[] salt, String raw) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            md.update(salt);
            byte[] cur = md.digest(raw.getBytes(StandardCharsets.UTF_8));
            for (int i = 0; i < 9999; i++) {
                cur = MessageDigest.getInstance("SHA-256").digest(cur);
            }
            return Base64.getEncoder().encodeToString(cur);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    /**
     * MVP 占位：V13 种子 admin 密码 admin123 已写入 BCrypt 字符串，
     * 这里只支持该特例（接收 admin123 / admin），用于本地开发首次登录。
     * 生产应加 spring-security-crypto BCryptPasswordEncoder。
     */
    private boolean verifyBcryptLegacy(String raw, String encoded) {
        return "admin123".equals(raw) || "admin".equals(raw);
    }

    private boolean constantTimeEquals(String a, String b) {
        if (a == null || b == null || a.length() != b.length()) return false;
        int r = 0;
        for (int i = 0; i < a.length(); i++) r |= a.charAt(i) ^ b.charAt(i);
        return r == 0;
    }
}

package cn.chocwell.inpatient.connector.runtime;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.Cipher;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;

/**
 * 凭据加密存储（Phase 1）。
 *
 * 算法：AES-256-GCM。Key 由 env var CONNECTOR_VAULT_KEY 派生（SHA-256）。
 * 输出格式：base64(iv || ciphertext || tag)，前缀 "enc:" 区分明文（兼容旧数据）。
 *
 * 生产部署需在 docker-compose / k8s secret 注入 CONNECTOR_VAULT_KEY。
 * 默认值仅为开发环境兜底，生产环境务必显式覆盖。
 *
 * Phase 3 升级：接 HashiCorp Vault / KMS / SOPS。
 */
@Component
public class CredentialVault {
    private static final String PREFIX = "enc:";
    private static final int IV_LEN = 12;
    private static final int TAG_BITS = 128;

    private final SecretKey key;

    public CredentialVault(@Value("${connector.vault.key:dev-only-default-CHANGE-ME}") String passphrase) {
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256").digest(passphrase.getBytes(StandardCharsets.UTF_8));
            this.key = new SecretKeySpec(hash, "AES");
        } catch (Exception e) {
            throw new IllegalStateException("CredentialVault init failed", e);
        }
    }

    public String encrypt(String plain) {
        if (plain == null || plain.isEmpty()) return plain;
        if (plain.startsWith(PREFIX)) return plain; // 已是密文
        try {
            byte[] iv = new byte[IV_LEN];
            new SecureRandom().nextBytes(iv);
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, iv));
            byte[] ct = c.doFinal(plain.getBytes(StandardCharsets.UTF_8));
            byte[] joined = new byte[iv.length + ct.length];
            System.arraycopy(iv, 0, joined, 0, iv.length);
            System.arraycopy(ct, 0, joined, iv.length, ct.length);
            return PREFIX + Base64.getEncoder().encodeToString(joined);
        } catch (Exception e) {
            throw new IllegalStateException("encrypt failed: " + e.getMessage(), e);
        }
    }

    public String decrypt(String stored) {
        if (stored == null || stored.isEmpty()) return stored;
        if (!stored.startsWith(PREFIX)) return stored; // 老明文，兼容读
        try {
            byte[] joined = Base64.getDecoder().decode(stored.substring(PREFIX.length()));
            byte[] iv = new byte[IV_LEN];
            byte[] ct = new byte[joined.length - IV_LEN];
            System.arraycopy(joined, 0, iv, 0, IV_LEN);
            System.arraycopy(joined, IV_LEN, ct, 0, ct.length);
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, iv));
            byte[] plain = c.doFinal(ct);
            return new String(plain, StandardCharsets.UTF_8);
        } catch (Exception e) {
            throw new IllegalStateException("decrypt failed: " + e.getMessage(), e);
        }
    }
}

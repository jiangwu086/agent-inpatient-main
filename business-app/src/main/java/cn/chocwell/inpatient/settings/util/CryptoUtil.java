package cn.chocwell.inpatient.settings.util;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.Cipher;
import javax.crypto.SecretKey;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.PBEKeySpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Base64;

/**
 * 简单的 AES-256-GCM 加密工具，PBKDF2-HMAC-SHA256 派生密钥。
 * 加密结果带前缀 "enc:"，便于业务层识别是否已加密。
 * 密钥来源：application.yml chocwell.crypto.master-key
 */
@Component
public class CryptoUtil {
    public static final String PREFIX = "enc:";
    private static final String SALT_PREFIX = "chocwell-inpatient::";
    private static final int IV_LEN = 12;
    private static final int TAG_BITS = 128;
    private static final int PBKDF2_ITER = 10_000;
    private static final int KEY_BITS = 256;

    private final SecretKey key;

    public CryptoUtil(@Value("${chocwell.crypto.master-key:change-me-in-prod-please-rotate-this-key-32b}") String master) {
        try {
            SecretKeyFactory f = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256");
            PBEKeySpec spec = new PBEKeySpec(master.toCharArray(),
                    (SALT_PREFIX + master.length()).getBytes(StandardCharsets.UTF_8),
                    PBKDF2_ITER, KEY_BITS);
            byte[] raw = f.generateSecret(spec).getEncoded();
            this.key = new SecretKeySpec(raw, "AES");
        } catch (Exception e) {
            throw new IllegalStateException("Failed to derive crypto key", e);
        }
    }

    public boolean isEncrypted(String s) {
        return s != null && s.startsWith(PREFIX);
    }

    public String encrypt(String plain) {
        if (plain == null || plain.isEmpty()) return plain;
        if (isEncrypted(plain)) return plain;
        try {
            byte[] iv = new byte[IV_LEN];
            new SecureRandom().nextBytes(iv);
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, iv));
            byte[] ct = c.doFinal(plain.getBytes(StandardCharsets.UTF_8));
            byte[] out = new byte[iv.length + ct.length];
            System.arraycopy(iv, 0, out, 0, iv.length);
            System.arraycopy(ct, 0, out, iv.length, ct.length);
            return PREFIX + Base64.getEncoder().encodeToString(out);
        } catch (Exception e) {
            throw new IllegalStateException("encrypt failed", e);
        }
    }

    public String decrypt(String enc) {
        if (enc == null || enc.isEmpty()) return enc;
        if (!isEncrypted(enc)) return enc;
        try {
            byte[] raw = Base64.getDecoder().decode(enc.substring(PREFIX.length()));
            byte[] iv = new byte[IV_LEN];
            byte[] ct = new byte[raw.length - IV_LEN];
            System.arraycopy(raw, 0, iv, 0, IV_LEN);
            System.arraycopy(raw, IV_LEN, ct, 0, ct.length);
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, iv));
            return new String(c.doFinal(ct), StandardCharsets.UTF_8);
        } catch (Exception e) {
            throw new IllegalStateException("decrypt failed", e);
        }
    }

    /** Mask sensitive strings for read responses. */
    public String mask(String value) {
        if (value == null || value.isEmpty()) return value;
        if (isEncrypted(value)) return "******";
        int len = value.length();
        if (len <= 4) return "****";
        return value.substring(0, 2) + "****" + value.substring(len - 2);
    }
}

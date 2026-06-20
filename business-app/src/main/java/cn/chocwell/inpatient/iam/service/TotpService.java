package cn.chocwell.inpatient.iam.service;

import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.ByteBuffer;
import java.security.SecureRandom;
import java.util.Base64;

/**
 * TOTP（RFC 6238）实现。
 *   - 30 秒窗口，6 位数字
 *   - HMAC-SHA1（兼容 Google Authenticator / Microsoft Authenticator）
 *   - 容忍 ±1 个窗口的时钟偏移
 */
@Service
public class TotpService {
    private static final int DIGITS = 6;
    private static final int PERIOD_SEC = 30;
    private static final int WINDOW_DRIFT = 1;
    private final SecureRandom rng = new SecureRandom();

    /** 生成 base32 secret，长度 32 字符（≈ 160 bits 熵）。 */
    public String generateSecret() {
        byte[] raw = new byte[20];
        rng.nextBytes(raw);
        return base32Encode(raw);
    }

    /** 生成 otpauth:// URI 用于二维码。 */
    public String otpAuthUri(String issuer, String accountName, String secret) {
        return "otpauth://totp/" + urlEncode(issuer) + ":" + urlEncode(accountName)
                + "?secret=" + secret
                + "&issuer=" + urlEncode(issuer)
                + "&algorithm=SHA1&digits=" + DIGITS + "&period=" + PERIOD_SEC;
    }

    /** 校验 6 位 code 是否对应当前 window（容忍 ±1）。 */
    public boolean verify(String secret, String code) {
        if (secret == null || code == null) return false;
        code = code.trim();
        if (code.length() != DIGITS) return false;
        long step = System.currentTimeMillis() / 1000 / PERIOD_SEC;
        byte[] key;
        try {
            key = base32Decode(secret);
        } catch (Exception e) {
            return false;
        }
        for (int i = -WINDOW_DRIFT; i <= WINDOW_DRIFT; i++) {
            String want = hotp(key, step + i);
            if (constantTimeEquals(want, code)) return true;
        }
        return false;
    }

    private String hotp(byte[] key, long counter) {
        try {
            byte[] buf = ByteBuffer.allocate(8).putLong(counter).array();
            Mac mac = Mac.getInstance("HmacSHA1");
            mac.init(new SecretKeySpec(key, "HmacSHA1"));
            byte[] h = mac.doFinal(buf);
            int offset = h[h.length - 1] & 0x0F;
            int bin = ((h[offset] & 0x7F) << 24)
                    | ((h[offset + 1] & 0xFF) << 16)
                    | ((h[offset + 2] & 0xFF) << 8)
                    | (h[offset + 3] & 0xFF);
            int otp = bin % (int) Math.pow(10, DIGITS);
            return String.format("%0" + DIGITS + "d", otp);
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    // ─── Base32 编解码 ────────────────────────────────
    private static final char[] B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".toCharArray();

    private static String base32Encode(byte[] data) {
        StringBuilder sb = new StringBuilder();
        int buf = 0, bits = 0;
        for (byte b : data) {
            buf = (buf << 8) | (b & 0xFF);
            bits += 8;
            while (bits >= 5) {
                bits -= 5;
                sb.append(B32[(buf >> bits) & 0x1F]);
            }
        }
        if (bits > 0) sb.append(B32[(buf << (5 - bits)) & 0x1F]);
        return sb.toString();
    }

    private static byte[] base32Decode(String s) {
        s = s.toUpperCase().replaceAll("[^A-Z2-7]", "");
        int len = s.length();
        byte[] out = new byte[len * 5 / 8];
        int buf = 0, bits = 0, idx = 0;
        for (char c : s.toCharArray()) {
            int v;
            if (c >= 'A' && c <= 'Z') v = c - 'A';
            else if (c >= '2' && c <= '7') v = 26 + (c - '2');
            else continue;
            buf = (buf << 5) | v;
            bits += 5;
            if (bits >= 8) {
                bits -= 8;
                out[idx++] = (byte) ((buf >> bits) & 0xFF);
            }
        }
        if (idx < out.length) {
            byte[] trimmed = new byte[idx];
            System.arraycopy(out, 0, trimmed, 0, idx);
            return trimmed;
        }
        return out;
    }

    private static String urlEncode(String s) {
        return java.net.URLEncoder.encode(s, java.nio.charset.StandardCharsets.UTF_8);
    }

    private static boolean constantTimeEquals(String a, String b) {
        if (a == null || b == null || a.length() != b.length()) return false;
        int r = 0;
        for (int i = 0; i < a.length(); i++) r |= a.charAt(i) ^ b.charAt(i);
        return r == 0;
    }

    /** 生成一组（10 个）8 位字母数字 recovery codes。 */
    public String[] generateRecoveryCodes(int count) {
        String[] codes = new String[count];
        byte[] buf = new byte[6];
        for (int i = 0; i < count; i++) {
            rng.nextBytes(buf);
            codes[i] = Base64.getUrlEncoder().withoutPadding().encodeToString(buf).toUpperCase();
        }
        return codes;
    }
}

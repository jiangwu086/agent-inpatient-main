package cn.chocwell.inpatient.his.service;

import cn.chocwell.inpatient.settings.util.CryptoUtil;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.OffsetDateTime;
import java.util.HexFormat;

/**
 * SSO 票据 + 哈希签字（ADR D24）。
 * - sign(ticket, payload, ts) → SHA-256(ticket | payloadCanonical | iso_ts)
 * - encrypt(ticket) → AES-GCM 加密 ticket 存数据库
 * - verify(signHash, ticket, payload, ts) → 取证时重算
 */
@Service
public class SsoSignService {
    private final CryptoUtil crypto;

    public SsoSignService(CryptoUtil crypto) {
        this.crypto = crypto;
    }

    /** 使用当前 ISO 时间签字（业务路径） */
    public String sign(String ssoTicket, String payload) {
        return sign(ssoTicket, payload, OffsetDateTime.now().toString());
    }

    /** 取证路径：传入历史时间戳重算 */
    public String sign(String ssoTicket, String payload, String isoTimestamp) {
        String src = nullSafe(ssoTicket) + "|" + canonicalize(payload) + "|" + nullSafe(isoTimestamp);
        return sha256Hex(src);
    }

    public boolean verify(String signHash, String ssoTicket, String payload, String isoTimestamp) {
        if (signHash == null) return false;
        String expected = sign(ssoTicket, payload, isoTimestamp);
        return constantTimeEquals(signHash, expected);
    }

    /** 加密 ticket 存 ticket_enc（30 天后清明文，由清理 job 触发） */
    public String encryptTicket(String ticket) {
        if (ticket == null || ticket.isBlank()) return null;
        return crypto.encrypt(ticket);
    }

    /** 解密 ticket（仅取证用） */
    public String decryptTicket(String enc) {
        if (enc == null) return null;
        return crypto.decrypt(enc);
    }

    /** 简单字符串 canonical（去除前后空白；保证一致） */
    static String canonicalize(String s) {
        if (s == null) return "";
        return s.trim();
    }

    static String sha256Hex(String src) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] out = md.digest(src.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(out);
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }

    static String nullSafe(String s) {
        return s == null ? "" : s;
    }

    static boolean constantTimeEquals(String a, String b) {
        if (a == null || b == null) return false;
        if (a.length() != b.length()) return false;
        int r = 0;
        for (int i = 0; i < a.length(); i++) r |= a.charAt(i) ^ b.charAt(i);
        return r == 0;
    }
}

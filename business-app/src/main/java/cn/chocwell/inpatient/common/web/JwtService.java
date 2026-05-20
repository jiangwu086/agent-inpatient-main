package cn.chocwell.inpatient.common.web;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.Map;
import java.util.UUID;

@Component
public class JwtService {
    private final SecretKey key;
    private final long expireSeconds;

    public JwtService(@Value("${chocwell.jwt.secret}") String secret,
                      @Value("${chocwell.jwt.expire-seconds:28800}") long expireSeconds) {
        byte[] bytes = secret.getBytes(StandardCharsets.UTF_8);
        if (bytes.length < 32) {
            byte[] padded = new byte[32];
            System.arraycopy(bytes, 0, padded, 0, bytes.length);
            bytes = padded;
        }
        this.key = Keys.hmacShaKeyFor(bytes);
        this.expireSeconds = expireSeconds;
    }

    public String issue(Long userId, String username, String sessionId, Map<String, Object> extra) {
        long now = System.currentTimeMillis();
        var builder = Jwts.builder()
                .id(UUID.randomUUID().toString())
                .subject(String.valueOf(userId))
                .claim("uid", userId)
                .claim("usr", username)
                .claim("sid", sessionId)
                .issuedAt(new Date(now))
                .expiration(new Date(now + expireSeconds * 1000));
        if (extra != null) {
            extra.forEach(builder::claim);
        }
        return builder.signWith(key, Jwts.SIG.HS256).compact();
    }

    public Claims parse(String token) {
        return Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload();
    }

    public long getExpireSeconds() {
        return expireSeconds;
    }
}

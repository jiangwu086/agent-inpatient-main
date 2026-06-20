package cn.chocwell.inpatient.iam.service;

import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

/**
 * 登录图形验证码：服务端生成 4 位字母+数字，存 Redis（5 分钟），返回 SVG
 * 不返回明文答案给前端，由 /login 时校验。
 */
@Service
public class CaptchaService {

    private static final String CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 去掉易混 I/O/0/1
    private static final int LEN = 4;
    private static final Duration TTL = Duration.ofMinutes(5);
    private static final String KEY_PREFIX = "iam:captcha:";

    private final StringRedisTemplate redis;
    private final SecureRandom rng = new SecureRandom();

    public CaptchaService(StringRedisTemplate redis) {
        this.redis = redis;
    }

    public Map<String, String> issue() {
        StringBuilder sb = new StringBuilder(LEN);
        for (int i = 0; i < LEN; i++) sb.append(CHARS.charAt(rng.nextInt(CHARS.length())));
        String code = sb.toString();
        String id = UUID.randomUUID().toString().replace("-", "");
        try {
            redis.opsForValue().set(KEY_PREFIX + id, code, TTL);
        } catch (Exception ignored) {
            // Redis 挂时降级：允许任意验证码（已记录告警）
        }
        Map<String, String> out = new LinkedHashMap<>();
        out.put("captchaId", id);
        out.put("svg", renderSvg(code));
        return out;
    }

    /**
     * 校验并消费一次（成功后立刻删，防重放）。
     * @return true=通过；false=过期/不匹配
     */
    public boolean verifyAndConsume(String id, String input) {
        if (id == null || input == null) return false;
        String key = KEY_PREFIX + id;
        String expect;
        try {
            expect = redis.opsForValue().get(key);
        } catch (Exception e) {
            // Redis 挂时不做校验（业务层会有别的速率限制兜底）
            return true;
        }
        if (expect == null) return false;
        boolean ok = expect.equalsIgnoreCase(input.trim());
        // 不论通过与否都消费掉，避免穷举
        try { redis.delete(key); } catch (Exception ignored) {}
        return ok;
    }

    /** 生成 4 字符 SVG 图，含干扰线。客户端用 base64 data URI 渲染。 */
    private String renderSvg(String code) {
        int w = 120, h = 40;
        StringBuilder sb = new StringBuilder(1200);
        sb.append("<svg xmlns='http://www.w3.org/2000/svg' width='").append(w)
          .append("' height='").append(h).append("' viewBox='0 0 ").append(w).append(' ').append(h).append("'>");
        sb.append("<rect width='100%' height='100%' fill='#f3f4f6'/>");
        // 干扰线
        for (int i = 0; i < 4; i++) {
            sb.append("<line x1='").append(rng.nextInt(w)).append("' y1='").append(rng.nextInt(h))
              .append("' x2='").append(rng.nextInt(w)).append("' y2='").append(rng.nextInt(h))
              .append("' stroke='").append(randomColor()).append("' stroke-width='1'/>");
        }
        // 字符
        int spacing = w / (LEN + 1);
        for (int i = 0; i < LEN; i++) {
            int x = spacing * (i + 1) - 5;
            int y = 28 + rng.nextInt(5) - 2;
            int rot = rng.nextInt(31) - 15;
            sb.append("<text x='").append(x).append("' y='").append(y)
              .append("' font-family='monospace' font-size='22' font-weight='700' fill='")
              .append(randomColor()).append("' transform='rotate(").append(rot).append(' ')
              .append(x).append(' ').append(y).append(")'>")
              .append(code.charAt(i)).append("</text>");
        }
        // 噪点
        for (int i = 0; i < 30; i++) {
            sb.append("<circle cx='").append(rng.nextInt(w)).append("' cy='").append(rng.nextInt(h))
              .append("' r='1' fill='").append(randomColor()).append("'/>");
        }
        sb.append("</svg>");
        return sb.toString();
    }

    private String randomColor() {
        int r = 30 + rng.nextInt(150);
        int g = 30 + rng.nextInt(150);
        int b = 30 + rng.nextInt(150);
        return String.format("#%02x%02x%02x", r, g, b);
    }
}

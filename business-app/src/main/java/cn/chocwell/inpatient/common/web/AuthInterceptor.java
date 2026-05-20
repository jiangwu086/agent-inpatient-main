package cn.chocwell.inpatient.common.web;

import cn.chocwell.inpatient.common.api.BusinessException;
import cn.chocwell.inpatient.common.api.ErrorCode;
import cn.chocwell.inpatient.iam.service.UserContextLoader;
import io.jsonwebtoken.Claims;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.util.AntPathMatcher;
import org.springframework.web.servlet.HandlerInterceptor;

import java.util.List;
import java.util.Set;

@Component
public class AuthInterceptor implements HandlerInterceptor {
    private static final Logger log = LoggerFactory.getLogger(AuthInterceptor.class);
    private static final AntPathMatcher MATCHER = new AntPathMatcher();

    private final JwtService jwt;
    private final TokenBlacklist blacklist;
    private final UserContextLoader loader;
    private final List<String> whitelist;

    public AuthInterceptor(JwtService jwt, TokenBlacklist blacklist, UserContextLoader loader,
                           @Value("${chocwell.auth.whitelist:}") List<String> whitelist) {
        this.jwt = jwt;
        this.blacklist = blacklist;
        this.loader = loader;
        this.whitelist = whitelist == null ? List.of() : whitelist;
    }

    @Override
    public boolean preHandle(HttpServletRequest req, HttpServletResponse resp, Object handler) {
        String uri = req.getRequestURI();
        for (String pat : whitelist) {
            if (MATCHER.match(pat, uri)) return true;
        }

        String h = req.getHeader("Authorization");
        String token = null;
        if (h != null && h.startsWith("Bearer ")) {
            token = h.substring(7);
        } else {
            token = req.getHeader("X-Token");
        }
        if (token == null || token.isBlank()) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED);
        }

        Claims claims;
        try {
            claims = jwt.parse(token);
        } catch (Exception e) {
            log.debug("JWT parse failed: {}", e.getMessage());
            throw new BusinessException(ErrorCode.UNAUTHORIZED, "登录已失效，请重新登录");
        }

        String jti = claims.getId();
        if (jti != null && blacklist.isRevoked(jti)) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED, "登录已被注销");
        }

        Long uid = claims.get("uid", Long.class);
        if (uid == null && claims.getSubject() != null) {
            try { uid = Long.parseLong(claims.getSubject()); } catch (Exception ignored) {}
        }
        String username = claims.get("usr", String.class);
        String sid = claims.get("sid", String.class);

        CurrentUser u = loader.load(uid, username, jti, sid);
        if (u == null) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED);
        }
        CurrentUserHolder.set(u);
        return true;
    }

    @Override
    public void afterCompletion(HttpServletRequest req, HttpServletResponse resp, Object handler, Exception ex) {
        CurrentUserHolder.clear();
    }
}

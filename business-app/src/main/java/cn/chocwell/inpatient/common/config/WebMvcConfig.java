package cn.chocwell.inpatient.common.config;

import cn.chocwell.inpatient.common.web.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.util.Arrays;
import java.util.List;

@Configuration
public class WebMvcConfig implements WebMvcConfigurer {

    private final AuthInterceptor authInterceptor;
    private final RbacInterceptor rbacInterceptor;
    private final RateLimitInterceptor rateLimitInterceptor;
    private final IdempotencyInterceptor idempotencyInterceptor;
    private final SecurityHeaderInterceptor securityHeaderInterceptor;
    private final CurrentUserResolver currentUserResolver;

    @Value("${chocwell.cors.allowed-origins:http://localhost:18800,http://localhost:5173}")
    private String corsAllowedOrigins;

    @Value("${chocwell.cors.allowed-methods:GET,POST,PUT,PATCH,DELETE,OPTIONS}")
    private String corsAllowedMethods;

    @Value("${chocwell.cors.allowed-headers:*}")
    private String corsAllowedHeaders;

    @Value("${chocwell.cors.allow-credentials:true}")
    private boolean corsAllowCredentials;

    @Value("${chocwell.cors.max-age:3600}")
    private long corsMaxAge;

    public WebMvcConfig(AuthInterceptor authInterceptor,
                        RbacInterceptor rbacInterceptor,
                        RateLimitInterceptor rateLimitInterceptor,
                        IdempotencyInterceptor idempotencyInterceptor,
                        SecurityHeaderInterceptor securityHeaderInterceptor,
                        CurrentUserResolver currentUserResolver) {
        this.authInterceptor = authInterceptor;
        this.rbacInterceptor = rbacInterceptor;
        this.rateLimitInterceptor = rateLimitInterceptor;
        this.idempotencyInterceptor = idempotencyInterceptor;
        this.securityHeaderInterceptor = securityHeaderInterceptor;
        this.currentUserResolver = currentUserResolver;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        // 安全头放最前面，对所有路径生效（含 actuator / swagger）
        registry.addInterceptor(securityHeaderInterceptor)
                .addPathPatterns("/**")
                .order(0);
        registry.addInterceptor(authInterceptor)
                .addPathPatterns("/api/**")
                .order(10);
        registry.addInterceptor(idempotencyInterceptor)
                .addPathPatterns("/api/**")
                .order(20);
        registry.addInterceptor(rateLimitInterceptor)
                .addPathPatterns("/api/**")
                .order(30);
        registry.addInterceptor(rbacInterceptor)
                .addPathPatterns("/api/**")
                .order(40);
    }

    @Override
    public void addArgumentResolvers(List<HandlerMethodArgumentResolver> resolvers) {
        resolvers.add(currentUserResolver);
    }

    /**
     * CORS 显式白名单配置。
     * 私有化部署：仅允许医院内网前端域名 / 端口。配置项 chocwell.cors.allowed-origins。
     * 不使用 allowedOriginPatterns("*") 以避免凭据 + 通配符的安全风险。
     */
    @Override
    public void addCorsMappings(CorsRegistry registry) {
        String[] origins = splitTrim(corsAllowedOrigins);
        String[] methods = splitTrim(corsAllowedMethods);
        String[] headers = splitTrim(corsAllowedHeaders);
        registry.addMapping("/api/**")
                .allowedOrigins(origins)
                .allowedMethods(methods)
                .allowedHeaders(headers)
                .exposedHeaders("X-Request-Id", "X-Trace-Id")
                .allowCredentials(corsAllowCredentials)
                .maxAge(corsMaxAge);
    }

    private static String[] splitTrim(String csv) {
        if (csv == null || csv.isBlank()) return new String[0];
        return Arrays.stream(csv.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toArray(String[]::new);
    }
}

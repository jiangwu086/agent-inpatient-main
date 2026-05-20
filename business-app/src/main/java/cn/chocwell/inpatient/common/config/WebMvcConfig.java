package cn.chocwell.inpatient.common.config;

import cn.chocwell.inpatient.common.web.*;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.util.List;

@Configuration
public class WebMvcConfig implements WebMvcConfigurer {

    private final AuthInterceptor authInterceptor;
    private final RbacInterceptor rbacInterceptor;
    private final RateLimitInterceptor rateLimitInterceptor;
    private final IdempotencyInterceptor idempotencyInterceptor;
    private final CurrentUserResolver currentUserResolver;

    public WebMvcConfig(AuthInterceptor authInterceptor,
                        RbacInterceptor rbacInterceptor,
                        RateLimitInterceptor rateLimitInterceptor,
                        IdempotencyInterceptor idempotencyInterceptor,
                        CurrentUserResolver currentUserResolver) {
        this.authInterceptor = authInterceptor;
        this.rbacInterceptor = rbacInterceptor;
        this.rateLimitInterceptor = rateLimitInterceptor;
        this.idempotencyInterceptor = idempotencyInterceptor;
        this.currentUserResolver = currentUserResolver;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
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
}

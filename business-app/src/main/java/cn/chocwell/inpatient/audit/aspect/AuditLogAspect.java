package cn.chocwell.inpatient.audit.aspect;

import cn.chocwell.inpatient.audit.annotation.AuditLog;
import cn.chocwell.inpatient.audit.entity.AuditLogEntity;
import cn.chocwell.inpatient.audit.service.AuditService;
import cn.chocwell.inpatient.common.web.CurrentUser;
import cn.chocwell.inpatient.common.web.CurrentUserHolder;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.aspectj.lang.reflect.MethodSignature;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.lang.reflect.Method;
import java.util.HashMap;
import java.util.Map;

@Aspect
@Component
public class AuditLogAspect {
    private static final Logger log = LoggerFactory.getLogger(AuditLogAspect.class);

    private final AuditService service;
    private final ObjectMapper om = new ObjectMapper();

    public AuditLogAspect(AuditService service) {
        this.service = service;
    }

    @Around("@annotation(cn.chocwell.inpatient.audit.annotation.AuditLog)")
    public Object around(ProceedingJoinPoint pjp) throws Throwable {
        long start = System.currentTimeMillis();
        MethodSignature sig = (MethodSignature) pjp.getSignature();
        Method method = sig.getMethod();
        AuditLog ann = method.getAnnotation(AuditLog.class);

        Object result = null;
        Throwable thrown = null;
        try {
            result = pjp.proceed();
            return result;
        } catch (Throwable t) {
            thrown = t;
            throw t;
        } finally {
            try {
                AuditLogEntity e = build(ann, pjp.getArgs(), result, thrown, System.currentTimeMillis() - start);
                service.record(e);
            } catch (Exception inner) {
                log.warn("audit aspect failed: {}", inner.getMessage());
            }
        }
    }

    private AuditLogEntity build(AuditLog ann, Object[] args, Object result,
                                 Throwable thrown, long durationMs) {
        AuditLogEntity e = new AuditLogEntity();
        e.setAction(ann.action());
        e.setResourceType(ann.resourceType().isEmpty() ? null : ann.resourceType());
        e.setCategory(ann.category().isEmpty() ? null : ann.category());
        e.setModule(ann.module().isEmpty() ? null : ann.module());
        e.setHighRisk("high".equalsIgnoreCase(ann.risk()));
        e.setDurationMs((int) Math.min(Integer.MAX_VALUE, durationMs));
        e.setResult(thrown == null ? "success" : "failure");
        if (thrown != null) e.setErrorMessage(thrown.getMessage());

        CurrentUser u = CurrentUserHolder.get();
        if (u != null) {
            e.setUserId(u.getId());
            e.setUserName(u.getDisplayName() == null ? u.getUsername() : u.getDisplayName());
            e.setSessionId(u.getSessionId());
        }

        ServletRequestAttributes attrs = (ServletRequestAttributes) RequestContextHolder.getRequestAttributes();
        if (attrs != null) {
            HttpServletRequest req = attrs.getRequest();
            e.setUserIp(req.getRemoteAddr());
            String ua = req.getHeader("User-Agent");
            if (ua != null) e.setUserAgent(ua.length() > 1024 ? ua.substring(0, 1024) : ua);
            String trace = req.getHeader("X-Trace-Id");
            if (trace != null) e.setTraceId(trace);
        }

        Map<String, Object> detail = new HashMap<>();
        detail.put("argsCount", args == null ? 0 : args.length);
        if (result != null) {
            String r = String.valueOf(result);
            detail.put("resultPreview", r.length() > 256 ? r.substring(0, 256) : r);
        }
        try {
            e.setDetailJson(om.writeValueAsString(detail));
        } catch (Exception ignored) {
            e.setDetailJson("{}");
        }
        return e;
    }
}

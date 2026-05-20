package cn.chocwell.inpatient.audit.aspect;

import cn.chocwell.inpatient.audit.entity.DataAccessLog;
import cn.chocwell.inpatient.audit.service.DataAccessLogger;
import cn.chocwell.inpatient.common.web.CurrentUser;
import cn.chocwell.inpatient.common.web.CurrentUserHolder;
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
import java.lang.reflect.Parameter;
import java.time.OffsetDateTime;

/**
 * 数据访问切面：扫描 {@link cn.chocwell.inpatient.audit.annotation.DataAccessLog} 注解，
 * 自动落库到 audit_data_access。
 * <p>主流程异常不阻塞业务（失败仅日志告警）。
 */
@Aspect
@Component
public class DataAccessAspect {
    private static final Logger log = LoggerFactory.getLogger(DataAccessAspect.class);

    private final DataAccessLogger logger;

    public DataAccessAspect(DataAccessLogger logger) {
        this.logger = logger;
    }

    @Around("@annotation(cn.chocwell.inpatient.audit.annotation.DataAccessLog)")
    public Object around(ProceedingJoinPoint pjp) throws Throwable {
        Object result;
        try {
            result = pjp.proceed();
        } finally {
            try {
                record(pjp);
            } catch (Exception inner) {
                log.warn("data-access aspect failed: {}", inner.getMessage());
            }
        }
        return result;
    }

    private void record(ProceedingJoinPoint pjp) {
        MethodSignature sig = (MethodSignature) pjp.getSignature();
        Method method = sig.getMethod();
        cn.chocwell.inpatient.audit.annotation.DataAccessLog ann =
                method.getAnnotation(cn.chocwell.inpatient.audit.annotation.DataAccessLog.class);
        if (ann == null) return;

        DataAccessLog entity = new DataAccessLog();
        entity.setAction(ann.action());
        entity.setResourceType(ann.resourceType());
        entity.setSensitivityLevel(ann.sensitivity());
        entity.setAccessedAt(OffsetDateTime.now());

        CurrentUser u = CurrentUserHolder.get();
        if (u != null) {
            entity.setUserId(u.getId());
            entity.setUsername(u.getDisplayName() == null ? u.getUsername() : u.getDisplayName());
        }
        if (entity.getUserId() == null) {
            // 无身份信息时不落库（避免污染审计表）
            return;
        }

        // 提取 resource_id / patient_id
        Object[] args = pjp.getArgs();
        Parameter[] params = method.getParameters();
        String resourceId = extractParam(params, args, ann.idParam());
        String patientIdStr = extractParam(params, args, ann.patientIdParam());

        if (resourceId != null) entity.setResourceId(resourceId);
        if (patientIdStr != null) {
            try {
                entity.setPatientId(Long.parseLong(patientIdStr));
            } catch (NumberFormatException ignore) {}
        }
        // 当资源就是 patient 时，把 resource_id 同步进 patient_id
        if (entity.getPatientId() == null && "patient".equalsIgnoreCase(ann.resourceType()) && resourceId != null) {
            try {
                entity.setPatientId(Long.parseLong(resourceId));
            } catch (NumberFormatException ignore) {}
        }

        ServletRequestAttributes attrs = (ServletRequestAttributes) RequestContextHolder.getRequestAttributes();
        if (attrs != null) {
            HttpServletRequest req = attrs.getRequest();
            entity.setIp(req.getRemoteAddr());
            String ua = req.getHeader("User-Agent");
            if (ua != null) entity.setUserAgent(ua.length() > 1024 ? ua.substring(0, 1024) : ua);
            String trace = req.getHeader("X-Trace-Id");
            if (trace != null) entity.setTraceId(trace);
            entity.setRequestUri(req.getRequestURI());
        }

        logger.record(entity);
    }

    private String extractParam(Parameter[] params, Object[] args, String name) {
        if (params == null || args == null || name == null || name.isEmpty()) return null;
        for (int i = 0; i < params.length && i < args.length; i++) {
            if (name.equals(params[i].getName()) && args[i] != null) {
                return String.valueOf(args[i]);
            }
        }
        return null;
    }
}

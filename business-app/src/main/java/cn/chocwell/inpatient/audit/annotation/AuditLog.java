package cn.chocwell.inpatient.audit.annotation;

import java.lang.annotation.*;

/**
 * 标注业务方法需要审计落库。
 */
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
@Documented
public @interface AuditLog {
    /** 动作 code，如 "user_create" */
    String action();

    /** 资源类型，如 "user" / "role" / "dept" */
    String resourceType() default "";

    /** 风险等级，high 会同步写 domain_event */
    String risk() default "low";

    /** 业务模块（iam / cdr / agent ...） */
    String module() default "";

    /** 分类，对齐前端 AuditActionCategory */
    String category() default "";
}

package cn.chocwell.inpatient.cdr.annotation;

import java.lang.annotation.*;

/**
 * 标记：仅允许内部 connector pipeline 调用。
 * CDR 是镜像层，外部 API 只读。
 * 后续 B4 connector pipeline 可加 AOP 校验 caller 是否合法。
 */
@Target({ElementType.METHOD, ElementType.TYPE})
@Retention(RetentionPolicy.RUNTIME)
@Documented
public @interface Internal {
    String value() default "";
}

package cn.chocwell.inpatient.common.web;

import java.lang.annotation.*;

/**
 * Controller 方法参数注解：自动注入 CurrentUser。
 */
@Target(ElementType.PARAMETER)
@Retention(RetentionPolicy.RUNTIME)
@Documented
public @interface CurrentUserArg {
    boolean required() default true;
}

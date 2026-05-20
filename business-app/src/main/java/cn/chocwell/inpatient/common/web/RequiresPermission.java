package cn.chocwell.inpatient.common.web;

import java.lang.annotation.*;

/**
 * 注解 Controller 方法所需权限。RbacInterceptor 校验。super_admin 跳过。
 */
@Target({ElementType.METHOD, ElementType.TYPE})
@Retention(RetentionPolicy.RUNTIME)
@Documented
public @interface RequiresPermission {
    /** 权限点 code，如 "iam:user_manage" */
    String[] value();

    /** 是否要求全部满足（默认 false 表示任一即可） */
    boolean all() default false;
}

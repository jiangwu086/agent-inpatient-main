package cn.chocwell.inpatient.audit.annotation;

import java.lang.annotation.*;

/**
 * 标注 read 类业务方法需要写入 audit_data_access。
 * <p>典型用法：在 Controller GET 方法或 Service 查询方法上：
 * <pre>
 * &#64;DataAccessLog(resourceType = "patient", sensitivity = "sensitive")
 * public PatientDto detail(@PathVariable Long id) { ... }
 * </pre>
 *
 * <p>切面会自动从 {@code @PathVariable id} 或 {@code patientId} 入参提取 resourceId / patientId。
 */
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
@Documented
public @interface DataAccessLog {
    /** 资源类型，如 patient / encounter / medication / observation / progress_note */
    String resourceType();

    /** 动作（默认 read，可写 export / search 等） */
    String action() default "read";

    /** 敏感等级 normal / sensitive / high_risk */
    String sensitivity() default "normal";

    /**
     * 用于从方法参数中提取 resource_id 的参数名（按顺序匹配）。
     * 默认按常见命名 id, resourceId 自动找。
     */
    String idParam() default "id";

    /**
     * 用于从方法参数中提取 patient_id 的参数名。
     * 当 resourceType=patient 时，patient_id 等于 resource_id。
     */
    String patientIdParam() default "patientId";
}

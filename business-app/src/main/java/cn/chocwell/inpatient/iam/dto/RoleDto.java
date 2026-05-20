package cn.chocwell.inpatient.iam.dto;

import lombok.Data;

import java.time.OffsetDateTime;
import java.util.List;

@Data
public class RoleDto {
    /** id 字段 = code，对齐前端 */
    private String id;
    private String code;
    private String name;
    private String description;
    private Boolean isSystem;
    private String status;
    private List<String> permissions;
    private Integer userCount;
    private String createdBy;
    private OffsetDateTime createdAt;
    private OffsetDateTime lastModifiedAt;
}

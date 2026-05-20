package cn.chocwell.inpatient.iam.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("iam_role_permission")
public class RolePermission {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long roleId;
    private Long permissionId;
    private OffsetDateTime createdAt;
}

package cn.chocwell.inpatient.iam.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("iam_user_role")
public class UserRole {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long userId;
    private Long roleId;
    private OffsetDateTime createdAt;
    private Long createdBy;
}

package cn.chocwell.inpatient.iam.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("iam_role_change_log")
public class RoleChangeLog {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long roleId;
    private String action;
    private String detail;
    private Long changedBy;
    private OffsetDateTime changedAt;
}

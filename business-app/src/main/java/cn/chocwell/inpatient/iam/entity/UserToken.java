package cn.chocwell.inpatient.iam.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName(value = "iam_user_token")
public class UserToken {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long userId;
    private String name;
    private String tokenPrefix;
    private String tokenHash;

    // PG text[] 数组：MyBatis 默认 typeHandler 不支持。
    // 从 ORM 排除，走自定义 mapper XML SELECT 单独填充 scope。
    @TableField(exist = false)
    private String[] scope;

    private OffsetDateTime createdAt;
    private OffsetDateTime lastUsedAt;
    private OffsetDateTime expiresAt;
    private OffsetDateTime revokedAt;
}

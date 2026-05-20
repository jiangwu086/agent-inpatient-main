package cn.chocwell.inpatient.iam.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import org.apache.ibatis.type.JdbcType;

import java.time.OffsetDateTime;

@Data
@TableName(value = "iam_user_token", autoResultMap = true)
public class UserToken {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long userId;
    private String name;
    private String tokenPrefix;
    private String tokenHash;

    @TableField(jdbcType = JdbcType.ARRAY)
    private String[] scope;

    private OffsetDateTime createdAt;
    private OffsetDateTime lastUsedAt;
    private OffsetDateTime expiresAt;
    private OffsetDateTime revokedAt;
}

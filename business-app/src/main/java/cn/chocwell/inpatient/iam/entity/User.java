package cn.chocwell.inpatient.iam.entity;

import cn.chocwell.inpatient.common.entity.BaseEntity;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.time.OffsetDateTime;

@Data
@EqualsAndHashCode(callSuper = true)
@TableName("iam_user")
public class User extends BaseEntity {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long tenantId;
    private String username;
    private String passwordHash;
    private String displayName;
    private String phone;
    private String email;
    private String avatarUrl;
    private String status;
    private OffsetDateTime lastLoginAt;

    // 双源
    private String source;
    private String sourceSystem;
    private String sourceId;
    private OffsetDateTime syncedAt;
    private String syncVersion;
    private Boolean editableLocally;

    private String staffNo;
    private Boolean mfaEnabled;
    private String mfaMethod;
    private String mfaSecretEncrypted;
    private OffsetDateTime passwordChangedAt;
    private Boolean mustChangePassword;
}

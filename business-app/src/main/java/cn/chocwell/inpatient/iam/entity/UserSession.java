package cn.chocwell.inpatient.iam.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("iam_user_session")
public class UserSession {
    @TableId(type = IdType.INPUT)
    private String id;
    private Long userId;
    private String ip;
    private String location;
    private String userAgent;
    private String device;
    private OffsetDateTime loggedInAt;
    private OffsetDateTime lastActiveAt;
    private OffsetDateTime expiresAt;
    private OffsetDateTime revokedAt;
}

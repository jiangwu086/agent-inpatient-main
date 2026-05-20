package cn.chocwell.inpatient.iam.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("iam_user_login_history")
public class UserLoginHistory {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long userId;
    private OffsetDateTime occurredAt;
    private String ip;
    private String device;
    private String userAgent;
    private String result;
    private String reason;
}

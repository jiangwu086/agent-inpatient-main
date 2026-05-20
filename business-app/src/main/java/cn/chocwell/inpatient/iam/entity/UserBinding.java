package cn.chocwell.inpatient.iam.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("iam_user_binding")
public class UserBinding {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long userId;
    private String provider;
    private String account;
    private OffsetDateTime boundAt;
    private OffsetDateTime unboundAt;
}

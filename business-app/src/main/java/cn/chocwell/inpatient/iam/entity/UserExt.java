package cn.chocwell.inpatient.iam.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("iam_user_ext")
public class UserExt {
    @TableId(value = "user_id", type = IdType.INPUT)
    private Long userId;
    private String title;
    private String gender;
    private String avatarColor;
    private OffsetDateTime joinedAt;
    private String lastLoginIp;
    private String backupEmail;
    private String securityQuestion;
    private String securityQuestionHash;
    private String officeLocation;
    private Integer birthYear;
    private String remark;
    private OffsetDateTime updatedAt;
}

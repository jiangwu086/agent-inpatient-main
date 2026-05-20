package cn.chocwell.inpatient.iam.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDate;
import java.time.OffsetDateTime;

@Data
@TableName("iam_user_certificate")
public class UserCertificate {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long userId;
    private String name;
    private String certNo;
    private LocalDate issuedAt;
    private LocalDate expiresAt;
    private String attachedUrl;
    private OffsetDateTime createdAt;
}

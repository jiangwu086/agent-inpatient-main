package cn.chocwell.inpatient.settings.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDate;
import java.time.OffsetDateTime;

@Data
@TableName("sys_license")
public class SysLicense {
    @TableId(type = IdType.AUTO)
    private Long id;
    private String licenseKeyHash;
    private String organization;
    private String issuedTo;
    private Integer bedCount;
    private String moduleCodesJson;
    private LocalDate issuedAt;
    private LocalDate expiresAt;
    private String status;
    private OffsetDateTime createdAt;
    private Long orgId;
}

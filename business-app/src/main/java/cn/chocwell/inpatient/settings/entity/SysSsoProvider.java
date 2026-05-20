package cn.chocwell.inpatient.settings.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableLogic;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("sys_sso_provider")
public class SysSsoProvider {
    @TableId(type = IdType.AUTO)
    private Long id;
    private String code;
    private String name;
    private String providerType;
    private Boolean enabled;
    private String domain;
    private String configJson;
    private Integer boundUsers;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
    @TableLogic
    private OffsetDateTime deletedAt;
    private Long orgId;
}

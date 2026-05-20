package cn.chocwell.inpatient.settings.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("sys_config")
public class SysConfig {
    @TableId(type = IdType.AUTO)
    private Long id;
    private String section;
    private String configKey;
    /** JSONB 用 String 接 */
    private String valueJson;
    private Boolean encrypted;
    private Integer versionNum;
    private String description;
    private Long updatedBy;
    private OffsetDateTime updatedAt;
    private OffsetDateTime createdAt;
    private Long orgId;
}

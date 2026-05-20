package cn.chocwell.inpatient.cohort.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableLogic;
import com.baomidou.mybatisplus.annotation.TableName;
import com.baomidou.mybatisplus.annotation.Version;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("cohort")
public class Cohort {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long tenantId;
    private String code;
    private String name;
    private String description;
    private String type;                 // dynamic / static
    @TableField(exist = false)
    private String filterJson;           // V5 legacy field (JSONB) - use String
    private String refreshCron;
    private OffsetDateTime lastRefreshedAt;
    private Integer memberCount;
    private Long ownerId;                // V5 字段
    private Long ownerUserId;            // V29 新字段
    private String visibility;           // private / department / public
    @TableField(exist = false)
    private String riskDistributionJson; // JSONB
    private Integer subscriberCount;
    private Integer agentRunCount;
    private Integer alertCount;
    private Long orgId;

    private OffsetDateTime createdAt;
    private Long createdBy;
    private OffsetDateTime updatedAt;
    private Long updatedBy;

    @TableLogic
    private OffsetDateTime deletedAt;

    @Version
    private Integer version;
}

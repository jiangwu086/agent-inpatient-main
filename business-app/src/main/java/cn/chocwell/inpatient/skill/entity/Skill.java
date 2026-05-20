package cn.chocwell.inpatient.skill.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableLogic;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("skill")
public class Skill {
    @TableId(type = IdType.INPUT)
    private Long id;
    private String code;
    private String name;
    private String description;
    private String invocationMode;       // sync / async
    private String endpointUrl;
    private String authMethod;
    private String authRef;
    private Integer timeoutSeconds;
    private String status;               // active / inactive / deprecated
    private OffsetDateTime lastSyncedAt;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
    private String docUrl;
    private String source;
    private String version;
    private Long ownerUserId;
    private Integer timeoutMs;
    private Integer retryCount;
    private OffsetDateTime syncedAt;
    private String category;
    private String skillType;

    @TableLogic
    private OffsetDateTime deletedAt;

    @TableField(exist = false)
    private String inputSchemaJson;
    @TableField(exist = false)
    private String outputSchemaJson;
    @TableField(exist = false)
    private String exampleJson;
}

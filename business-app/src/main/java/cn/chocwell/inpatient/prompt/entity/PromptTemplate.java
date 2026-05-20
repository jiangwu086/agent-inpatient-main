package cn.chocwell.inpatient.prompt.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableLogic;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("prompt_template")
public class PromptTemplate {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long tenantId;
    private String code;
    private String name;
    private String category;
    private String description;
    private Long currentVersionId;
    private Long ownerUserId;
    private String ownerName;
    private OffsetDateTime createdAt;
    private Long createdBy;
    private OffsetDateTime updatedAt;

    @TableLogic
    private OffsetDateTime deletedAt;
}

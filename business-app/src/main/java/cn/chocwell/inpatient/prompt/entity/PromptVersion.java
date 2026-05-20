package cn.chocwell.inpatient.prompt.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("prompt_template_version")
public class PromptVersion {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long templateId;
    private Integer version;
    private String content;
    private String systemPrompt;
    private String changelog;
    private String status;             // draft / testing / canary / active / archived / published
    private Integer canaryPct;
    private OffsetDateTime publishedAt;
    private OffsetDateTime createdAt;
    private Long createdBy;

    @TableField(exist = false)
    private String variablesJson;
}

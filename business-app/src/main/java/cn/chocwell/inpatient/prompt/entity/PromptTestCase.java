package cn.chocwell.inpatient.prompt.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableLogic;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("prompt_test_case")
public class PromptTestCase {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long templateId;
    private String name;
    private String description;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
    private Long createdBy;
    private Long orgId;

    @TableLogic
    private OffsetDateTime deletedAt;

    @TableField(exist = false)
    private String inputJson;
    @TableField(exist = false)
    private String expectedKeywordsJson;
}

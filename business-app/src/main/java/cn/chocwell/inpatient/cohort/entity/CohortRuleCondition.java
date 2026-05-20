package cn.chocwell.inpatient.cohort.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("cohort_rule_condition")
public class CohortRuleCondition {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long cohortId;
    private String field;
    private String fieldDetail;
    private String operator;

    @TableField(exist = false)
    private String valueJson;  // JSONB → String

    private String logicOp;
    private Integer sortOrder;
    private OffsetDateTime createdAt;
    private Long orgId;
}

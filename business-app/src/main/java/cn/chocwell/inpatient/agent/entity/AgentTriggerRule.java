package cn.chocwell.inpatient.agent.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableLogic;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("agent_trigger_rule")
public class AgentTriggerRule {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long agentId;
    private String ruleType;            // event / cron / manual / api / rule / cohort
    private String triggerEvent;
    private String cronExpr;
    private Boolean enabled;
    private Integer priority;
    private String description;
    private String detail;
    private OffsetDateTime createdAt;
    private Long orgId;

    @TableLogic
    private OffsetDateTime deletedAt;

    @TableField(exist = false)
    private String conditionsJson;
}

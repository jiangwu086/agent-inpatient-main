package cn.chocwell.inpatient.agent.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("agent_skill_ref")
public class AgentSkillRef {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long agentId;
    private Long skillId;
    private String skillType;
    private Boolean required;
    private Integer sortOrder;
    private OffsetDateTime createdAt;
    private Long orgId;
}

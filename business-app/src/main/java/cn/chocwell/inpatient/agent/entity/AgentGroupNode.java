package cn.chocwell.inpatient.agent.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableLogic;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("agent_group_node")
public class AgentGroupNode {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long groupId;
    private String nodeKey;          // V6
    private String nodeId;           // V26 — 前端 'n1' 标识
    private String nodeType;         // agent / skill / condition / branch / merge / start / end
    private Long agentId;
    private Long skillId;
    private Integer positionX;
    private Integer positionY;
    private String agentName;
    private OffsetDateTime createdAt;
    private Long orgId;

    @TableLogic
    private OffsetDateTime deletedAt;

    @TableField(exist = false)
    private String configJson;
}

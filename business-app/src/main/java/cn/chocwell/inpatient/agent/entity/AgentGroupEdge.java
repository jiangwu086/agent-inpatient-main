package cn.chocwell.inpatient.agent.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableLogic;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("agent_group_edge")
public class AgentGroupEdge {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long groupId;
    private String fromNodeId;
    private String toNodeId;
    private String condition;
    private Integer sortOrder;
    private OffsetDateTime createdAt;
    private Long orgId;

    @TableLogic
    private OffsetDateTime deletedAt;
}

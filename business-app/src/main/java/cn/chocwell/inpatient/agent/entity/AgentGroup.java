package cn.chocwell.inpatient.agent.entity;

import cn.chocwell.inpatient.common.entity.BaseEntity;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import lombok.EqualsAndHashCode;

@Data
@EqualsAndHashCode(callSuper = true)
@TableName("agent_group")
public class AgentGroup extends BaseEntity {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long tenantId;
    private String code;
    private String name;
    private String description;
    private String status;          // draft / active / canary / paused

    @TableField(exist = false)
    private String dagJson;
}

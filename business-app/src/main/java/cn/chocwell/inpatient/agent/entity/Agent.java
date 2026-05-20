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
@TableName("agent")
public class Agent extends BaseEntity {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long tenantId;
    private String code;
    private String name;
    private String category;
    private String description;
    private Long currentVersionId;
    private String status;             // draft / testing / canary / active / paused / archived
    private String triggerEvent;
    private Boolean highRisk;
    private String businessCategory;   // V14
    private Long ownerUserId;          // V26

    // PG 数组：trigger_types / applicable_depts / stages — 不参与 MP 自动映射
    @TableField(exist = false)
    private java.util.List<String> triggerTypes;

    @TableField(exist = false)
    private java.util.List<Long> applicableDepts;

    @TableField(exist = false)
    private java.util.List<String> stages;
}

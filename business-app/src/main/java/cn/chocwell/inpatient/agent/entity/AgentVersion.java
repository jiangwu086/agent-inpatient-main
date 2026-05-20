package cn.chocwell.inpatient.agent.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

@Data
@TableName("agent_version")
public class AgentVersion {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long agentId;
    private Integer version;
    private Long promptTemplateId;
    private String promptInline;
    private String model;
    private String llmModel;            // V26
    private BigDecimal temperature;
    private Integer maxTokens;
    private Integer canaryPct;
    private Integer canaryPercent;      // V26 别名
    private OffsetDateTime publishedAt;
    private String changeNote;
    private OffsetDateTime createdAt;
    private Long createdBy;

    // JSONB
    @TableField(exist = false)
    private String inputSchemaJson;
    @TableField(exist = false)
    private String outputSchemaJson;
    @TableField(exist = false)
    private String toolsJson;

    // PG 数组
    @TableField(exist = false)
    private java.util.List<Long> canaryDepts;

    // 衍生：status（active / canary / archived / draft），来自当前 agent.current_version_id 比对
    @TableField(exist = false)
    private String status;
    @TableField(exist = false)
    private String changelog;
}

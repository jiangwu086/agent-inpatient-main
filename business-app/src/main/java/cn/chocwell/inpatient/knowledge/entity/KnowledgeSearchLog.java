package cn.chocwell.inpatient.knowledge.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

@Data
@TableName("knowledge_search_log")
public class KnowledgeSearchLog {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long kbId;
    private String query;
    private BigDecimal topScore;
    private Integer passagesCount;
    private Integer latencyMs;
    private Long calledByAgentId;
    private OffsetDateTime ts;
    private Long orgId;
}

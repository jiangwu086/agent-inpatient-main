package cn.chocwell.inpatient.cohort.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("cohort_snapshot")
public class CohortSnapshot {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long cohortId;
    private OffsetDateTime snapshotAt;
    private Integer memberCount;
    private Integer riskHigh;
    private Integer riskMedium;
    private Integer riskLow;
    private Integer riskUnknown;

    @TableField(exist = false)
    private String membersJson;
    @TableField(exist = false)
    private String ruleSnapshotJson;

    private Long createdBy;
    private Long orgId;
}

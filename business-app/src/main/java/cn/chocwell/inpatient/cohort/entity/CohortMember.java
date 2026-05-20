package cn.chocwell.inpatient.cohort.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("cohort_member")
public class CohortMember {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long cohortId;
    private Long patientId;
    private OffsetDateTime snapshotAt;
    private OffsetDateTime removedAt;
}

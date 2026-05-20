package cn.chocwell.inpatient.skill.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDate;
import java.time.OffsetDateTime;

@Data
@TableName("skill_daily_stat")
public class SkillDailyStat {
    private Long skillId;
    private LocalDate statDate;
    private Long invocations;
    private Long succeeded;
    private Long failed;
    private Long timeout;
    private Integer avgDurationMs;
    private Integer p95DurationMs;
    private OffsetDateTime updatedAt;
    private Long orgId;
}

package cn.chocwell.inpatient.cdr.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;

@Data
@TableName("cdr_ward_status_daily")
public class WardStatusDaily {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long deptId;
    private String deptName;
    private String wardCode;
    private LocalDate date;
    private Integer totalBeds;
    private Integer occupiedBeds;
    private BigDecimal occupancyPct;
    private Integer admissions;
    private Integer discharges;
    private Integer icuPatients;
    private Integer criticalPatients;
    private BigDecimal avgLosDay;
    private String sourceSystem;
    private String sourceId;
    private OffsetDateTime syncedAt;
    private Long orgId;
}

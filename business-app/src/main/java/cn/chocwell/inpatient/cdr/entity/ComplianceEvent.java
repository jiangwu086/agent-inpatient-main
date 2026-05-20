package cn.chocwell.inpatient.cdr.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDate;
import java.time.OffsetDateTime;

@Data
@TableName("cdr_compliance_event")
public class ComplianceEvent {
    @TableId(type = IdType.AUTO)
    private Long id;
    private LocalDate date;
    private String category;
    private String eventType;
    private Boolean passed;
    private Integer countValue;
    /** JSONB - String 接 */
    private String detailJson;
    private String sourceSystem;
    private OffsetDateTime syncedAt;
    private Long orgId;
}

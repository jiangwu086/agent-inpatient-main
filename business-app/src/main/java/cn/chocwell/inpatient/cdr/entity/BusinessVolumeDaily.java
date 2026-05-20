package cn.chocwell.inpatient.cdr.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDate;
import java.time.OffsetDateTime;

@Data
@TableName("cdr_business_volume_daily")
public class BusinessVolumeDaily {
    @TableId(type = IdType.AUTO)
    private Long id;
    private LocalDate date;
    private String source;
    private Integer countValue;
    private Long amountCents;
    /** JSONB - String 接 */
    private String extensionJson;
    private String sourceSystem;
    private OffsetDateTime syncedAt;
    private Long orgId;
}

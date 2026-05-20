package cn.chocwell.inpatient.cdr.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;

@Data
@TableName("cdr_finance_drug_revenue")
public class FinanceDrugRevenue {
    @TableId(type = IdType.AUTO)
    private Long id;
    private LocalDate date;
    private Long deptId;
    private Long drugId;
    private String drugName;
    private String atcCode;
    private Boolean isCentralized;
    private Long revenueCents;
    private BigDecimal quantity;
    private String sourceSystem;
    private OffsetDateTime syncedAt;
    private Long orgId;
}

package cn.chocwell.inpatient.connector.entity;

import cn.chocwell.inpatient.common.entity.BaseEntity;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

@Data
@EqualsAndHashCode(callSuper = true)
@TableName("connector_source")
public class ConnectorSource extends BaseEntity {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long tenantId;
    private String code;
    private String name;
    private String sourceType;          // db_pull / hl7_mllp / fhir_subscription / webhook / file_watch
    private String status;              // active / paused / error
    private OffsetDateTime lastSyncAt;
    private String lastError;
    private String description;

    // V19 扩展
    private String vendorType;          // his / lis / cis / pacs ...
    private String direction;           // pull / push / bidirectional
    private String vendorName;
    private String vendorVersion;
    private String syncMode;            // realtime / incremental / batch
    private Integer syncIntervalSec;
    private Long todayEvents;
    private BigDecimal successRate;
    private String endpoint;
    private Long ownerId;

    // JSONB 字段：用 String 接（合约要求 B1 规约）
    @TableField(exist = false)
    private String configJson;

    @TableField(exist = false)
    private String resourceTypesJson;
}

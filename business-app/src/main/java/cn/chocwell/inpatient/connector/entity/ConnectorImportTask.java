package cn.chocwell.inpatient.connector.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;

@Data
@TableName("connector_import_task")
public class ConnectorImportTask {
    @TableId(type = IdType.AUTO)
    private Long id;
    private String taskName;
    private String source;
    private Long connectorId;

    @TableField(exist = false)
    private String resourceTypesJson;

    private LocalDate rangeFrom;
    private LocalDate rangeTo;
    private String status;
    private Long totalCount;
    private Long doneCount;
    private Long failedCount;
    private BigDecimal rateRowsPerSec;
    private OffsetDateTime etaAt;
    private BigDecimal progress;
    private String description;
    private OffsetDateTime startedAt;
    private OffsetDateTime finishedAt;
    private Long creatorId;

    @TableField(exist = false)
    private String extensionJson;

    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
    private Long orgId;
}

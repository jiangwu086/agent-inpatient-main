package cn.chocwell.inpatient.connector.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("connector_endpoint")
public class ConnectorEndpoint {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long connectorId;
    private String name;
    private String httpMethod;
    private String path;
    private String scheduleCron;
    private String bodyTemplate;
    @TableField(exist = false)
    private String headersJson;
    private Long mappingId;
    private String resourceType;
    private Boolean enabled;
    private OffsetDateTime lastPulledAt;
    private String lastStatus;
    private String lastError;
    private Integer lastRows;
    private Integer sortOrder;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
    private String queryTemplate;   // db_pull SQL
    private Integer fetchSize;
    @TableField(exist = false)
    private String extraJson;
}

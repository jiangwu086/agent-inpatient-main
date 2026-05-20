package cn.chocwell.inpatient.connector.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("connector_mapping_version")
public class ConnectorMappingVersion {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long mappingId;
    private String version;
    private String changelog;
    private String status;                  // draft / testing / active / archived

    @TableField(exist = false)
    private String fieldsSnapshot;          // JSONB

    @TableField(exist = false)
    private String fieldDiffJson;           // JSONB

    private OffsetDateTime createdAt;
    private Long createdBy;
    private OffsetDateTime publishedAt;
    private Long orgId;
}

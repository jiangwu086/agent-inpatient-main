package cn.chocwell.inpatient.connector.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

@Data
@TableName("connector_mapping_field")
public class ConnectorMappingField {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long mappingId;
    private String sourceField;
    private String sourceType;
    private String targetField;
    private String targetType;
    private String ruleType;             // direct / value_map / dictionary / expression / llm_extract / constant
    private String transformation;
    private String defaultValue;
    private Boolean required;
    private BigDecimal coverage;
    private String sample;
    private String note;
    private Integer sortOrder;
    private OffsetDateTime createdAt;
    private Long orgId;
}

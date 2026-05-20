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
@TableName("connector_mapping")
public class ConnectorMapping extends BaseEntity {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long sourceId;
    private String targetResource;
    // version 字段由 BaseEntity 提供并带 @Version 乐观锁；不在子类重复声明
    private String currentVersion;      // V20 新字段：当前生效版本号字符串
    private String code;
    private String description;
    private Long ownerId;
    private String mappingYaml;
    private String status;              // draft / active / archived
    private BigDecimal fieldCoveragePct;
    private OffsetDateTime lastTestedAt;

    @TableField(exist = false)
    private String mappingJson;
}

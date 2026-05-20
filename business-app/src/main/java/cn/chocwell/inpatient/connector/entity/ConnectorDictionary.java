package cn.chocwell.inpatient.connector.entity;

import cn.chocwell.inpatient.common.entity.BaseEntity;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import lombok.EqualsAndHashCode;

@Data
@EqualsAndHashCode(callSuper = true)
@TableName("connector_dictionary")
public class ConnectorDictionary extends BaseEntity {
    @TableId(type = IdType.INPUT)
    private Long id;
    private String code;
    private String name;
    private String description;
}

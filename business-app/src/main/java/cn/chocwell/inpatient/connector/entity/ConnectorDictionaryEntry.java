package cn.chocwell.inpatient.connector.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

@Data
@TableName("connector_dictionary_entry")
public class ConnectorDictionaryEntry {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long dictId;
    private String sourceCode;
    private String sourceLabel;
    private String standardCode;
    private String standardLabel;
    private BigDecimal confidence;
    private String matchStatus;          // auto / human_confirmed / rejected / unmatched
    private OffsetDateTime lastUsedAt;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
}

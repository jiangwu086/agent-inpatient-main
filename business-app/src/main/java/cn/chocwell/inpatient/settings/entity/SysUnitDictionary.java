package cn.chocwell.inpatient.settings.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

@Data
@TableName("sys_unit_dictionary")
public class SysUnitDictionary {
    @TableId(value = "code", type = IdType.INPUT)
    private String code;
    private String nameZh;
    private String nameEn;
    private String category;
    private BigDecimal conversionToSi;
    private String siUnitCode;
    private String displayFormat;
    private OffsetDateTime createdAt;
}

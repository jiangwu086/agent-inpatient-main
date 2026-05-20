package cn.chocwell.inpatient.cdr.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

/**
 * ATC 药物分类字典（核心 seed）。
 */
@Data
@TableName("sys_atc_dict")
public class SysAtcDict {
    @TableId(value = "atc_code", type = IdType.INPUT)
    private String atcCode;
    private String nameZh;
    private String nameEn;
    private String parentCode;
    private Integer level;
    private Boolean isAntibiotic;
    private Boolean isHighAlert;
    private String note;
    private OffsetDateTime createdAt;
}

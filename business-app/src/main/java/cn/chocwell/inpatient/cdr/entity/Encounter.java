package cn.chocwell.inpatient.cdr.entity;

import cn.chocwell.inpatient.common.entity.BaseEntity;
import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.time.OffsetDateTime;

@Data
@EqualsAndHashCode(callSuper = true)
@TableName("cdr_encounter")
public class Encounter extends BaseEntity {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long patientId;
    @TableField("class")
    private String encounterClass;
    private String status;
    private Long admitDeptId;
    private Long currentDeptId;
    private String bedNo;
    private String hospitalizationNo;
    private OffsetDateTime admittedAt;
    private OffsetDateTime dischargedAt;
    private Integer lengthOfStayDays;
    private String admitDiagnosis;
    private String chiefComplaint;
    private String dischargeSummary;

    @TableField(exist = false)
    private String extensionJson;

    private String sourceSystem;
    private String sourceId;
    private OffsetDateTime syncedAt;
    private String syncVersion;
}

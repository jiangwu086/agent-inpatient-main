package cn.chocwell.inpatient.cdr.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("cdr_patient_ext")
public class PatientExt {
    @TableId(value = "patient_id", type = IdType.INPUT)
    private Long patientId;
    private String riskLevel;
    private String marriage;
    private String bloodType;
    private String rh;
    private String occupation;
    private String address;
    private String emergencyContactName;
    private String emergencyContactRelation;
    private String emergencyContactPhone;
    private String insuranceType;
    private String admissionRoute;
    private String chiefComplaint;
    private String presentIllness;
    private String pastHistory;
    private String surgicalHistory;
    private String bloodTransfusion;
    private String familyHistory;
    private String marriageHistory;

    @TableField(exist = false)
    private String socialHistoryJson;
    @TableField(exist = false)
    private String extensionJson;

    private OffsetDateTime updatedAt;
}

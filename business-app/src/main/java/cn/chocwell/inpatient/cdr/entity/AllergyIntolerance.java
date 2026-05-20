package cn.chocwell.inpatient.cdr.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableLogic;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("cdr_allergy_intolerance")
public class AllergyIntolerance {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long patientId;
    private String substanceCode;
    private String substanceLabel;
    private String type;
    private String severity;
    private String reaction;
    private OffsetDateTime recordedAt;

    @TableField(exist = false)
    private String extensionJson;

    private String sourceSystem;
    private String sourceId;
    private OffsetDateTime syncedAt;
    private String syncVersion;

    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
    @TableLogic
    private OffsetDateTime deletedAt;
}

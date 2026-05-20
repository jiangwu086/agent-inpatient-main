package cn.chocwell.inpatient.cdr.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableLogic;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("cdr_progress_note")
public class ProgressNote {
    @TableId(type = IdType.INPUT)
    private Long id;
    private Long encounterId;
    private Long patientId;
    private OffsetDateTime recordedAt;
    private String category;
    private String title;
    private String content;
    private Long authorId;
    private String authorName;
    private String sourceSystem;
    private String sourceId;
    private OffsetDateTime syncedAt;
    private String syncVersion;

    @TableField(exist = false)
    private String extensionJson;

    private OffsetDateTime createdAt;
    private Long orgId;
    @TableLogic
    private OffsetDateTime deletedAt;
}

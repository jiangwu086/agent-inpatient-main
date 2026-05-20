package cn.chocwell.inpatient.settings.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("sys_backup_history")
public class SysBackupHistory {
    @TableId(type = IdType.AUTO)
    private Long id;
    private OffsetDateTime startedAt;
    private OffsetDateTime completedAt;
    private Long sizeMb;
    private Integer durationSec;
    private String status;
    private String backupTarget;
    private String errorMessage;
    private String triggeredBy;
    private Long createdBy;
    private Long orgId;
}

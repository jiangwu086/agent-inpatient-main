package cn.chocwell.inpatient.connector.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("connector_import_task_event")
public class ConnectorImportTaskEvent {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long taskId;
    private OffsetDateTime ts;
    private String level;
    private String message;

    @TableField(exist = false)
    private String rawPayload;

    private Long orgId;
}

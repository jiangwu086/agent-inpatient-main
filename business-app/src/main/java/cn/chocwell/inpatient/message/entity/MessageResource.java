package cn.chocwell.inpatient.message.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

@Data
@TableName("msg_message_resource")
public class MessageResource {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long messageId;
    private String resourceType;
    private String resourceId;
    private String label;
    private String link;
    private Long orgId;
}

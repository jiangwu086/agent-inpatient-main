package cn.chocwell.inpatient.message.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("msg_message")
public class Message {
    @TableId(type = IdType.AUTO)
    private Long id;
    private String category;
    private String priority;
    private Long recipientId;
    private Long senderId;
    private String senderName;
    private String title;
    private String summary;
    private String body;
    private String status;
    private OffsetDateTime readAt;
    private OffsetDateTime archivedAt;
    private OffsetDateTime createdAt;
    private Long orgId;
}

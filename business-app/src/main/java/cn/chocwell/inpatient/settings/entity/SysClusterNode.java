package cn.chocwell.inpatient.settings.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("sys_cluster_node")
public class SysClusterNode {
    @TableId(type = IdType.AUTO)
    private Long id;
    private String host;
    private String ip;
    private String role;
    private String status;
    private OffsetDateTime uptimeStartedAt;
    private OffsetDateTime lastHeartbeatAt;
    private String appVersion;
    private String metadataJson;
    private Long orgId;
}

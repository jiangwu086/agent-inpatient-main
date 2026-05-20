package cn.chocwell.inpatient.report.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableLogic;
import com.baomidou.mybatisplus.annotation.TableName;
import com.baomidou.mybatisplus.annotation.Version;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("rpt_report")
public class Report {
    @TableId(type = IdType.AUTO)
    private Long id;
    private String reportNo;
    private String title;
    private String type;
    private String version;

    private Long agentId;
    private String agentName;
    private String agentVersion;
    private Long patientId;
    private String patientName;
    private Long encounterId;
    private Long cohortId;
    private String cohortName;
    private Long deptId;
    private String deptName;

    private Long creatorId;
    private String creatorName;
    private Long reviewerId;
    private String reviewerName;
    private Long publisherId;
    private String publisherName;

    private String status;
    private String summary;
    private Integer viewCount;
    private Integer downloadCount;

    @TableField(exist = false)
    private String extensionJson;

    private OffsetDateTime createdAt;
    private OffsetDateTime submittedAt;
    private OffsetDateTime reviewedAt;
    private OffsetDateTime publishedAt;
    private OffsetDateTime archivedAt;
    private OffsetDateTime updatedAt;

    @TableLogic
    private OffsetDateTime deletedAt;

    @Version
    @TableField("version_num")
    private Integer versionNum;

    private Long orgId;
}

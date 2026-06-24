package cn.chocwell.inpatient.pharm.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("ai_recommendation")
public class AiRecommendation {
    private Long id;
    private Long orgId;
    private Long patientId;
    private Long encounterId;
    private String kind;
    private String candidatePayload;          // JSON 文本，业务层做 ObjectMapper 解析
    private String aiPromptHash;
    private String aiModelVersion;
    private String aiInputSnapshotHash;
    private OffsetDateTime generatedAt;
    private Long createdByAgentId;
    private String status;
    private OffsetDateTime expiresAt;
}

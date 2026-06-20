package cn.chocwell.inpatient.pharm.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("evidence_chain_entry")
public class EvidenceChainEntry {
    private Long id;
    private Long recommendationId;
    private String step;
    private String actorType;
    private Long actorId;
    private OffsetDateTime at;
    private String ipHash;
    private String uaHash;
    private String dataHash;
    private String prevHash;
    private String thisHash;
    private String payloadJson;
}

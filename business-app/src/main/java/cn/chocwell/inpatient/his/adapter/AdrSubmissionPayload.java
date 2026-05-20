package cn.chocwell.inpatient.his.adapter;

import lombok.Data;

/**
 * NMPA 提交载荷（脱敏后）。
 */
@Data
public class AdrSubmissionPayload {
    private Long adrReportId;
    private String targetSystem;
    private String payloadJson;   // 脱敏后的 JSON
}

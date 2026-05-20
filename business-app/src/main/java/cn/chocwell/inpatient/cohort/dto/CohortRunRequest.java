package cn.chocwell.inpatient.cohort.dto;

import lombok.Data;

@Data
public class CohortRunRequest {
    private Long agentId;
    private String agentName;
    private String triggeredBy;        // manual / cron / event / api
    private String batchName;          // 可选自定义
}

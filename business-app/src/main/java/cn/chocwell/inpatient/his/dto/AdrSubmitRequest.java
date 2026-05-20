package cn.chocwell.inpatient.his.dto;

import lombok.Data;

@Data
public class AdrSubmitRequest {
    private Long adrReportId;
    private String targetSystem;     // nmpa_national / prov_drug_admin / hospital_internal
}

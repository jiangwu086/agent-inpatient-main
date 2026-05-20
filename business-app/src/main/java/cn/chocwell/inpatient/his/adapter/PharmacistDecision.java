package cn.chocwell.inpatient.his.adapter;

import lombok.Data;

@Data
public class PharmacistDecision {
    private String decision;       // accept / amend / reject
    private String comment;
    private Long pharmacistId;
    private String pharmacistName;
}

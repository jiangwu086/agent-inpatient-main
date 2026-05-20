package cn.chocwell.inpatient.his.dto;

import lombok.Data;

@Data
public class PharmacistDecideRequest {
    private Long reviewId;
    private String decision;        // accept / amend / reject
    private String comment;
    private String ssoTicket;
}

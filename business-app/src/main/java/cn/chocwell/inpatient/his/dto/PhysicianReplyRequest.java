package cn.chocwell.inpatient.his.dto;

import lombok.Data;

@Data
public class PhysicianReplyRequest {
    private Long reviewId;
    private String response;        // accept / disagree
    private String reason;
    private String ssoTicket;
}

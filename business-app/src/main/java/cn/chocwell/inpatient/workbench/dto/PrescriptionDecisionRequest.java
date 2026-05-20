package cn.chocwell.inpatient.workbench.dto;

import lombok.Data;

import java.util.List;

@Data
public class PrescriptionDecisionRequest {
    private String note;
    private List<Long> ids;       // 批量场景使用
    private Boolean notifyPrescriber;
    /** B8 三方签字：药师 SSO 票据 */
    private String ssoTicket;
}

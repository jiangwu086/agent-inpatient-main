package cn.chocwell.inpatient.his.adapter;

import lombok.Data;

@Data
public class NmpaSubmissionResult {
    private boolean success;
    private String externalRefNo;
    private String ackStatus;          // submitted / reviewing / accepted / rejected
    private String ackMessage;
    private String ackPayloadJson;
    private String errorMessage;
}

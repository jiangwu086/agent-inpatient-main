package cn.chocwell.inpatient.his.adapter;

import lombok.Data;

import java.time.OffsetDateTime;

@Data
public class NmpaAckStatus {
    private String externalRefNo;
    private String ackStatus;          // submitted / reviewing / accepted / rejected
    private String ackMessage;
    private OffsetDateTime ackAt;
}

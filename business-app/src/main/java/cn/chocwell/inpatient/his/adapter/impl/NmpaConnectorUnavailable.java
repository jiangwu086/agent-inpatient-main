package cn.chocwell.inpatient.his.adapter.impl;

import cn.chocwell.inpatient.his.adapter.AdrSubmissionPayload;
import cn.chocwell.inpatient.his.adapter.INmpaConnector;
import cn.chocwell.inpatient.his.adapter.NmpaAckStatus;
import cn.chocwell.inpatient.his.adapter.NmpaSubmissionResult;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.time.OffsetDateTime;

@Component
@ConditionalOnProperty(name = "chocwell.his.enable-real-his", havingValue = "false", matchIfMissing = true)
public class NmpaConnectorUnavailable implements INmpaConnector {
    private static final String MESSAGE = "真实国家药监 ADR 上报接口未接入，不能提交外部上报";

    @Override
    public NmpaSubmissionResult submitAdr(AdrSubmissionPayload payload) {
        NmpaSubmissionResult r = new NmpaSubmissionResult();
        r.setSuccess(false);
        r.setAckStatus("unavailable");
        r.setAckMessage(MESSAGE);
        r.setErrorMessage(MESSAGE);
        return r;
    }

    @Override
    public NmpaAckStatus queryStatus(String externalRefNo) {
        NmpaAckStatus s = new NmpaAckStatus();
        s.setExternalRefNo(externalRefNo);
        s.setAckStatus("unavailable");
        s.setAckMessage(MESSAGE);
        s.setAckAt(OffsetDateTime.now());
        return s;
    }
}

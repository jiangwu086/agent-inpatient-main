package cn.chocwell.inpatient.his.adapter.impl;

import cn.chocwell.inpatient.his.adapter.AdrSubmissionPayload;
import cn.chocwell.inpatient.his.adapter.INmpaConnector;
import cn.chocwell.inpatient.his.adapter.NmpaAckStatus;
import cn.chocwell.inpatient.his.adapter.NmpaSubmissionResult;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.time.OffsetDateTime;
import java.util.UUID;

@Component
@ConditionalOnProperty(name = "chocwell.his.enable-real-his", havingValue = "false", matchIfMissing = true)
public class NmpaConnectorMock implements INmpaConnector {
    private static final Logger log = LoggerFactory.getLogger(NmpaConnectorMock.class);

    @Override
    public NmpaSubmissionResult submitAdr(AdrSubmissionPayload payload) {
        log.info("[NMPA-MOCK] submitAdr adrReportId={} target={}", payload.getAdrReportId(), payload.getTargetSystem());
        NmpaSubmissionResult r = new NmpaSubmissionResult();
        r.setSuccess(true);
        r.setExternalRefNo("NMPA-" + UUID.randomUUID().toString().substring(0, 12));
        r.setAckStatus("submitted");
        r.setAckMessage("Mock NMPA accepted");
        r.setAckPayloadJson("{\"echo\":\"ok\"}");
        return r;
    }

    @Override
    public NmpaAckStatus queryStatus(String externalRefNo) {
        NmpaAckStatus s = new NmpaAckStatus();
        s.setExternalRefNo(externalRefNo);
        s.setAckStatus("accepted");
        s.setAckMessage("Mock 已受理");
        s.setAckAt(OffsetDateTime.now());
        return s;
    }
}

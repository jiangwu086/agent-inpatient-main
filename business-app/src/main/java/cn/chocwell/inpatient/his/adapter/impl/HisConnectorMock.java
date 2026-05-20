package cn.chocwell.inpatient.his.adapter.impl;

import cn.chocwell.inpatient.his.adapter.HisPushResult;
import cn.chocwell.inpatient.his.adapter.IHisConnector;
import cn.chocwell.inpatient.his.adapter.PharmacistDecision;
import cn.chocwell.inpatient.his.entity.BillingCharge;
import cn.chocwell.inpatient.his.entity.DischargeDocWriteback;
import cn.chocwell.inpatient.his.entity.ProgressNoteWriteback;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * 默认 mock 实现：返回 success + 伪造 his_ref_no。
 * 真实厂商 adapter 接入时通过 @ConditionalOnProperty 禁用。
 * 切换：application.yml chocwell.his.enable-real-his=true 时禁用 mock。
 */
@Component
@ConditionalOnProperty(name = "chocwell.his.enable-real-his", havingValue = "false", matchIfMissing = true)
public class HisConnectorMock implements IHisConnector {
    private static final Logger log = LoggerFactory.getLogger(HisConnectorMock.class);

    @Override
    public HisPushResult pushPrescriptionDecision(Long signoffId, PharmacistDecision decision) {
        log.info("[HIS-MOCK] pushPrescriptionDecision signoffId={} decision={}", signoffId, decision.getDecision());
        return HisPushResult.ok("HIS-DEC-" + signoffId + "-" + shortUuid(), "{\"ack\":\"ok\"}");
    }

    @Override
    public HisPushResult pushBillingCharge(BillingCharge charge) {
        log.info("[HIS-MOCK] pushBillingCharge encounterId={} amount={} date={}",
                charge.getEncounterId(), charge.getAmountCents(), charge.getChargeDate());
        return HisPushResult.ok("HIS-BC-" + shortUuid(), "{\"ack\":\"ok\",\"chargeNo\":\"AUTO\"}");
    }

    @Override
    public HisPushResult pushProgressNote(ProgressNoteWriteback note) {
        log.info("[HIS-MOCK] pushProgressNote encounterId={} sourceType={}",
                note.getEncounterId(), note.getSourceType());
        return HisPushResult.ok("HIS-DOC-" + shortUuid(), "{\"docId\":\"AUTO\"}");
    }

    @Override
    public HisPushResult pushDischargeDoc(DischargeDocWriteback doc) {
        log.info("[HIS-MOCK] pushDischargeDoc encounterId={}", doc.getEncounterId());
        return HisPushResult.ok("HIS-DIS-" + shortUuid(), "{\"docId\":\"AUTO\"}");
    }

    @Override
    public void onPhysicianReply(String hisOrderId, String response, String reason) {
        log.info("[HIS-MOCK] onPhysicianReply hisOrderId={} response={} reason={}",
                hisOrderId, response, reason);
    }

    private static String shortUuid() {
        return UUID.randomUUID().toString().substring(0, 8);
    }
}

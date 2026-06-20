package cn.chocwell.inpatient.his.adapter.impl;

import cn.chocwell.inpatient.his.adapter.HisPushResult;
import cn.chocwell.inpatient.his.adapter.IHisConnector;
import cn.chocwell.inpatient.his.adapter.PharmacistDecision;
import cn.chocwell.inpatient.his.entity.BillingCharge;
import cn.chocwell.inpatient.his.entity.DischargeDocWriteback;
import cn.chocwell.inpatient.his.entity.ProgressNoteWriteback;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

/**
 * 默认禁用实现：未配置真实 HIS adapter 时，所有通用 HIS 推送都明确失败。
 */
@Component
@ConditionalOnProperty(name = "chocwell.his.enable-real-his", havingValue = "false", matchIfMissing = true)
public class HisConnectorUnavailable implements IHisConnector {
    private static final String MESSAGE = "真实 HIS adapter 未接入，不能执行通用 HIS 推送";

    @Override
    public HisPushResult pushPrescriptionDecision(Long signoffId, PharmacistDecision decision) {
        return HisPushResult.fail(503, MESSAGE + "：处方审方结果");
    }

    @Override
    public HisPushResult pushBillingCharge(BillingCharge charge) {
        return HisPushResult.fail(503, MESSAGE + "：收费写回");
    }

    @Override
    public HisPushResult pushProgressNote(ProgressNoteWriteback note) {
        return HisPushResult.fail(503, MESSAGE + "：病程记录写回");
    }

    @Override
    public HisPushResult pushDischargeDoc(DischargeDocWriteback doc) {
        return HisPushResult.fail(503, MESSAGE + "：出院文书写回");
    }

    @Override
    public HisPushResult pushInpatientReviewAdvice(Long reportId, String payloadJson) {
        return HisPushResult.fail(503, MESSAGE + "：住院诊查建议写回");
    }

    @Override
    public void onPhysicianReply(String hisOrderId, String response, String reason) {
        throw new IllegalStateException(MESSAGE + "：医生反馈回调");
    }
}

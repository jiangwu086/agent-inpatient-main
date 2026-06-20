package cn.chocwell.inpatient.his.adapter;

import cn.chocwell.inpatient.his.entity.BillingCharge;
import cn.chocwell.inpatient.his.entity.DischargeDocWriteback;
import cn.chocwell.inpatient.his.entity.ProgressNoteWriteback;

/**
 * HIS 厂商对接抽象层。
 * 详见 ADR D23（adapter 矩阵）。
 * 业务层不直连 HIS，必须通过本接口。
 */
public interface IHisConnector {

    /** 推送审方决策给 HIS（医生端看到药师反馈） */
    HisPushResult pushPrescriptionDecision(Long signoffId, PharmacistDecision decision);

    /** 推送 15 元加收医嘱 */
    HisPushResult pushBillingCharge(BillingCharge charge);

    /** 推送病程到 HIS */
    HisPushResult pushProgressNote(ProgressNoteWriteback note);

    /** 推送出院小结到 HIS */
    HisPushResult pushDischargeDoc(DischargeDocWriteback doc);

    /** 推送住院诊查·药师建议到 HIS（医生端在 HIS 看到审定建议） */
    HisPushResult pushInpatientReviewAdvice(Long reportId, String payloadJson);

    /** HIS callback：医生回复（同意 / 不同意 + 理由）*/
    void onPhysicianReply(String hisOrderId, String response, String reason);
}

package cn.chocwell.inpatient.his.adapter;

/**
 * NMPA / 省药监 ADR 上报抽象层。
 */
public interface INmpaConnector {
    /** ADR 上报国家系统（同步调用） */
    NmpaSubmissionResult submitAdr(AdrSubmissionPayload payload);

    /** 主动查询受理状态 */
    NmpaAckStatus queryStatus(String externalRefNo);
}

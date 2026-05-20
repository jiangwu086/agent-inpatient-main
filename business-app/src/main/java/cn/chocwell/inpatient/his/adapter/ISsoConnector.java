package cn.chocwell.inpatient.his.adapter;

/**
 * SSO 票据验证 + 签字哈希。
 * 详见 ADR D24（SSO 票据签字方案）。
 */
public interface ISsoConnector {
    /** 验证 SSO 票据有效性 */
    SsoVerifyResult verifyTicket(String ticket);

    /** 计算签字哈希 = SHA-256(ticket + payloadCanonical + isoTimestamp) */
    String calcSignHash(String ticket, String payload);
}

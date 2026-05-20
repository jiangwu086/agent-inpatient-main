package cn.chocwell.inpatient.his.adapter;

import lombok.Data;

import java.time.OffsetDateTime;

/**
 * HIS 推送结果（mock / 真实厂商通用）。
 */
@Data
public class HisPushResult {
    private boolean success;
    private Integer httpStatus;
    private String hisRefNo;          // HIS 返回单号 / doc_id / charge_no
    private String responseBody;
    private String errorMessage;
    private OffsetDateTime occurredAt;
    private Integer durationMs;

    public static HisPushResult ok(String hisRefNo, String body) {
        HisPushResult r = new HisPushResult();
        r.success = true;
        r.httpStatus = 200;
        r.hisRefNo = hisRefNo;
        r.responseBody = body;
        r.occurredAt = OffsetDateTime.now();
        return r;
    }

    public static HisPushResult fail(int status, String err) {
        HisPushResult r = new HisPushResult();
        r.success = false;
        r.httpStatus = status;
        r.errorMessage = err;
        r.occurredAt = OffsetDateTime.now();
        return r;
    }
}

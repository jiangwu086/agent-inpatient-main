package cn.chocwell.inpatient.his.service;

import lombok.AllArgsConstructor;
import lombok.Data;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

/**
 * 15 元加收封顶规则（核心商业逻辑）：
 * - 住院起算 30 天内：累计 ≤ 90 元
 * - 超过 30 天：累计 ≤ 150 元
 * 调用方需提供：入院日 / 当前累计已收（cents）/ 本次 charge 金额（cents）。
 */
public final class BillingCapRule {

    public static final long CAP_30_DAYS_CENTS = 9000L;     // 90 元
    public static final long CAP_TOTAL_CENTS  = 15000L;     // 150 元

    private BillingCapRule() {}

    public static Outcome evaluate(LocalDate admittedDate, LocalDate chargeDate,
                                   long accumulatedCents, long thisChargeCents) {
        if (admittedDate == null) admittedDate = chargeDate;
        long daysSinceAdmit = ChronoUnit.DAYS.between(admittedDate, chargeDate);
        long after = accumulatedCents + thisChargeCents;
        if (daysSinceAdmit < 0) daysSinceAdmit = 0;

        boolean inFirst30 = daysSinceAdmit < 30;
        long applicableCap = inFirst30 ? CAP_30_DAYS_CENTS : CAP_TOTAL_CENTS;

        if (after <= applicableCap) {
            return new Outcome("within_cap", null, thisChargeCents);
        }
        // 超出：本次只能收差额，差额 <=0 则 waived
        long allowed = Math.max(0L, applicableCap - accumulatedCents);
        if (allowed == 0) {
            return new Outcome("waived", "累计已达封顶 " + (applicableCap / 100) + " 元", 0L);
        }
        return new Outcome("exceeded",
                "本次拟收 " + (thisChargeCents / 100) + " 元会突破封顶 "
                        + (applicableCap / 100) + " 元，仅可收 " + (allowed / 100) + " 元",
                allowed);
    }

    @Data
    @AllArgsConstructor
    public static class Outcome {
        private String status;            // within_cap / exceeded / waived
        private String reason;            // for exceeded / waived
        private long allowedCents;        // 实际可收金额（cents）
    }
}

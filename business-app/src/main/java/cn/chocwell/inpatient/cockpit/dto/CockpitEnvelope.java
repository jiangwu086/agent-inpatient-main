package cn.chocwell.inpatient.cockpit.dto;

import lombok.Data;

import java.time.LocalDate;
import java.time.OffsetDateTime;

/** 驾驶舱响应外壳 {asOf, generatedAt, data}（合同 §2.10.5）。 */
@Data
public class CockpitEnvelope<T> {
    private LocalDate asOf;
    private OffsetDateTime generatedAt;
    private T data;

    public static <T> CockpitEnvelope<T> of(LocalDate asOf, OffsetDateTime generatedAt, T data) {
        CockpitEnvelope<T> e = new CockpitEnvelope<>();
        e.asOf = asOf;
        e.generatedAt = generatedAt;
        e.data = data;
        return e;
    }
}

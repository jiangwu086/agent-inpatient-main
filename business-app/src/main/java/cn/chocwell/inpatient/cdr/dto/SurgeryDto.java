package cn.chocwell.inpatient.cdr.dto;

import lombok.Data;

import java.time.OffsetDateTime;

@Data
public class SurgeryDto {
    private Long id;
    private String name;
    private OffsetDateTime performedAt;
    private String surgeon;
    private String anesthesia;
    private String asaGrade;
    private Integer durationMin;
    private String findings;
}

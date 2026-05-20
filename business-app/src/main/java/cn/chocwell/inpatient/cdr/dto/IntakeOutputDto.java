package cn.chocwell.inpatient.cdr.dto;

import lombok.Data;

import java.time.LocalDate;

@Data
public class IntakeOutputDto {
    private LocalDate date;
    private Integer intake;
    private Integer output;
    private Integer urine;
    private Integer crrt;
    private Integer balance;
    private Integer intakeOral;
    private Integer intakeIv;
    private Integer outputDrain;
}

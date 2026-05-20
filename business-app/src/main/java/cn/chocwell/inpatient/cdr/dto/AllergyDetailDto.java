package cn.chocwell.inpatient.cdr.dto;

import lombok.Data;

@Data
public class AllergyDetailDto {
    private Long id;
    private String substance;
    private String reaction;
    private String severity;
    private String type;
}

package cn.chocwell.inpatient.connector.dto;

import lombok.Data;

@Data
public class DictionaryEntryDto {
    private Long id;
    private String dictCode;
    private String sourceCode;
    private String sourceLabel;
    private String standardCode;
    private String standardLabel;
    private Double confidence;
    private String matchStatus;        // auto / human_confirmed / rejected / unmatched
}

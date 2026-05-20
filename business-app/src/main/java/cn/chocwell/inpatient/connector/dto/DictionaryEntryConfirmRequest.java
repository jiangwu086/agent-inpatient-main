package cn.chocwell.inpatient.connector.dto;

import lombok.Data;

@Data
public class DictionaryEntryConfirmRequest {
    private String standardCode;
    private String standardLabel;
    private String comment;
}

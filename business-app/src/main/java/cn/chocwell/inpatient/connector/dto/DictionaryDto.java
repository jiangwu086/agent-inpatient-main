package cn.chocwell.inpatient.connector.dto;

import lombok.Data;

@Data
public class DictionaryDto {
    private Long id;
    private String code;
    private String name;
    private String description;
    private Long entryCount;
    private Long unmatchedCount;
    private Long autoCount;
    private Long confirmedCount;
    private Long rejectedCount;
}

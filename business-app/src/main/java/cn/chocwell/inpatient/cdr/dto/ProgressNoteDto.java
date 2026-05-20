package cn.chocwell.inpatient.cdr.dto;

import lombok.Data;

import java.time.OffsetDateTime;

@Data
public class ProgressNoteDto {
    private Long id;
    private OffsetDateTime date;
    private String type;       // 首次病程 / 日常病程 / ...
    private String title;
    private String note;
    private String by;
}

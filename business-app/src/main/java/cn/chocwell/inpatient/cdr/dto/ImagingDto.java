package cn.chocwell.inpatient.cdr.dto;

import lombok.Data;

import java.time.OffsetDateTime;

@Data
public class ImagingDto {
    private Long id;
    private String type;
    private String site;
    private OffsetDateTime examinedAt;
    private String finding;
    private String conclusion;
    private String attachedDocUrl;
}

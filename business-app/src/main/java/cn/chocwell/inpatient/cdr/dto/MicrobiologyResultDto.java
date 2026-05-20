package cn.chocwell.inpatient.cdr.dto;

import lombok.Data;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;

@Data
public class MicrobiologyResultDto {
    private Long id;
    private String sample;
    private OffsetDateTime collectedAt;
    private OffsetDateTime reportedAt;
    private String method;
    private String result;
    private String organism;
    private String colonyCount;
    private String interpretation;
    private List<Map<String, String>> sensitivity; // [{drug,result}]
}

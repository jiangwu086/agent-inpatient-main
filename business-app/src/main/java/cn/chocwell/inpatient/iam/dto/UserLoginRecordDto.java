package cn.chocwell.inpatient.iam.dto;

import lombok.Data;

import java.time.OffsetDateTime;

@Data
public class UserLoginRecordDto {
    private OffsetDateTime ts;
    private String ip;
    private String device;
    private String result;
    private String reason;
}

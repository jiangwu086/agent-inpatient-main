package cn.chocwell.inpatient.iam.dto;

import lombok.Data;

import java.time.OffsetDateTime;

@Data
public class UserActivityDto {
    private OffsetDateTime ts;
    private String action;
    private String resource;
    private String result;
    private String ip;
    private String detail;
}

package cn.chocwell.inpatient.iam.dto;

import lombok.Data;

import java.time.OffsetDateTime;

@Data
public class UserSessionDto {
    private String id;
    private String ip;
    private String location;
    private String userAgent;
    private String device;
    private OffsetDateTime loggedInAt;
    private OffsetDateTime lastActiveAt;
    private Boolean isCurrent;
    private Boolean active;
}

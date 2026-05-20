package cn.chocwell.inpatient.iam.dto;

import lombok.Data;
import lombok.EqualsAndHashCode;

import java.util.List;

@Data
@EqualsAndHashCode(callSuper = true)
public class UserDetailDto extends UserDto {
    private List<UserActivityDto> activities;
    private List<UserSessionDto> sessions;
    private List<UserLoginRecordDto> loginHistory;
}

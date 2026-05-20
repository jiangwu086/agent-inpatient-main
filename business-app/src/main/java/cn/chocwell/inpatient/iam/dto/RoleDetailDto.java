package cn.chocwell.inpatient.iam.dto;

import lombok.Data;
import lombok.EqualsAndHashCode;

import java.time.OffsetDateTime;
import java.util.List;

@Data
@EqualsAndHashCode(callSuper = true)
public class RoleDetailDto extends RoleDto {
    private List<RoleChangeDto> changeLog;

    @Data
    public static class RoleChangeDto {
        private OffsetDateTime ts;
        private String by;
        private String action;
        private String detail;
    }
}

package cn.chocwell.inpatient.iam.dto;

import lombok.Data;
import lombok.EqualsAndHashCode;

import java.time.LocalDate;
import java.util.List;

@Data
@EqualsAndHashCode(callSuper = true)
public class DeptDetailDto extends DeptDto {
    private List<WeeklyStat> weeklyStats;

    @Data
    public static class WeeklyStat {
        private LocalDate date;
        private Integer prescriptions;
        private Integer orders;
        private Integer rounds;
        private Integer consults;
    }
}

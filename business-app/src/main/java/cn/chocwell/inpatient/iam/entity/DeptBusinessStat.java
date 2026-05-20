package cn.chocwell.inpatient.iam.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.LocalDate;

@Data
@TableName("iam_dept_business_stat")
public class DeptBusinessStat {
    private Long deptId;
    private LocalDate statDate;
    private Integer prescriptions;
    private Integer orders;
    private Integer rounds;
    private Integer consults;
}

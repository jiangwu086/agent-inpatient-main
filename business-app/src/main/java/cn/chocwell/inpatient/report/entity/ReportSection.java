package cn.chocwell.inpatient.report.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("rpt_report_section")
public class ReportSection {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long reportId;
    private Integer sortOrder;
    private String title;

    @TableField(exist = false)
    private String contentJson;

    private OffsetDateTime createdAt;
    private Long orgId;
}

package cn.chocwell.inpatient.report.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("rpt_reference")
public class ReportReference {
    @TableId(type = IdType.AUTO)
    private Long id;
    private Long reportId;
    private String refType;
    private String name;
    private String detail;
    private String url;
    private Integer sortOrder;
    private OffsetDateTime createdAt;
    private Long orgId;
}

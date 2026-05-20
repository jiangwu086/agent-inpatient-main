package cn.chocwell.inpatient.iam.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;
import org.apache.ibatis.type.JdbcType;

import java.time.OffsetDateTime;

@Data
@TableName(value = "iam_dept_ext", autoResultMap = true)
public class DeptExt {
    @TableId(value = "dept_id", type = IdType.INPUT)
    private Long deptId;
    private String kind;
    private String hisCode;
    private Long managerUserId;
    private Long pharmacistInChargeUserId;
    private String phone;
    private String location;
    private Integer bedCount;

    @TableField(jdbcType = JdbcType.ARRAY)
    private Long[] agentIds;

    private String status;
    private OffsetDateTime updatedAt;
}

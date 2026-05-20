package cn.chocwell.inpatient.iam.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName(value = "iam_dept_ext")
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

    // PG bigint[] 数组字段，MyBatis 默认 typeHandler 不支持。
    // 走自定义聚合查询填充（DeptService 通过 dept_id 单独 SELECT agent_ids），
    // 此处从 ORM 排除，避免 SqlSessionFactory 初始化失败。
    @TableField(exist = false)
    private Long[] agentIds;

    private String status;
    private OffsetDateTime updatedAt;
}

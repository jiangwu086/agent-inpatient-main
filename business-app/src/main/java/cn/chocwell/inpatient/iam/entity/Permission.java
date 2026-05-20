package cn.chocwell.inpatient.iam.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("iam_permission")
public class Permission {
    @TableId(type = IdType.INPUT)
    private Long id;
    private String code;
    private String name;
    private String module;
    private String description;
    private String category;
    private String groupName;
    private String risk;
    private OffsetDateTime createdAt;
}

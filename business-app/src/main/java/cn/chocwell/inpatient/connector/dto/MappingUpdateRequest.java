package cn.chocwell.inpatient.connector.dto;

import lombok.Data;

import java.util.List;

@Data
public class MappingUpdateRequest {
    private String code;
    private String description;
    private String status;
    /** 更新时附带 changelog 用于自动生成 version 记录 */
    private String changelog;
    /** 字段整体替换 + 服务端 diff */
    private List<MappingFieldRuleDto> fields;
}

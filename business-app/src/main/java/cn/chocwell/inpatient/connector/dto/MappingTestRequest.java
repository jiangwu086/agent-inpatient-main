package cn.chocwell.inpatient.connector.dto;

import com.fasterxml.jackson.databind.JsonNode;
import lombok.Data;

@Data
public class MappingTestRequest {
    /** 输入样本 JSON */
    private JsonNode input;
    /** 是否进行 schema 校验 */
    private Boolean validate;
}

package cn.chocwell.inpatient.iam.dto;

import com.fasterxml.jackson.databind.JsonNode;
import lombok.Data;

/**
 * 用户偏好 DTO（按前端 Preferences 形状）。
 * 直接以 JsonNode 暴露 7 个 jsonb 字段，便于前后端无损往返。
 */
@Data
public class PreferencesDto {
    private JsonNode appearance;
    private JsonNode workScene;
    private JsonNode defaultView;
    private JsonNode shortcuts;
    private JsonNode notifications;
    private JsonNode data;
    private JsonNode privacy;
}

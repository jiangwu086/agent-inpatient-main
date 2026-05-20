package cn.chocwell.inpatient.iam.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("iam_user_preference")
public class UserPreference {
    @TableId(value = "user_id", type = IdType.INPUT)
    private Long userId;
    private String appearanceJson;
    private String workSceneJson;
    private String defaultViewJson;
    private String shortcutsJson;
    private String notificationsJson;
    private String dataJson;
    private String privacyJson;
    private OffsetDateTime updatedAt;
}

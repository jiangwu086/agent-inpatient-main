package cn.chocwell.inpatient.settings.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableLogic;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("sys_llm_endpoint")
public class SysLlmEndpoint {
    @TableId(type = IdType.AUTO)
    private Long id;
    private String code;
    private String name;
    private String provider;
    private String endpoint;
    private String apiKeyEncrypted;
    private String model;
    private Integer contextLength;
    private Integer gpuCount;
    private String gpuType;
    private Boolean isDefault;
    private Boolean isEmbedding;
    @com.baomidou.mybatisplus.annotation.TableField("unit_price_cents_per_1k_in")
    private Integer unitPriceCentsPer1kIn;
    @com.baomidou.mybatisplus.annotation.TableField("unit_price_cents_per_1k_out")
    private Integer unitPriceCentsPer1kOut;
    private Integer rateLimitQpm;
    private Integer timeoutSeconds;
    private String status;
    private OffsetDateTime lastHealthAt;
    private String lastHealthStatus;
    private String lastHealthMessage;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;
    @TableLogic
    private OffsetDateTime deletedAt;
    private Long orgId;
}

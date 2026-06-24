package cn.chocwell.inpatient.pharm.entity;

import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

import java.time.OffsetDateTime;

@Data
@TableName("doctor_adoption")
public class DoctorAdoption {
    private Long id;
    private Long recommendationId;
    private Long pharmacistReviewId;
    private Long doctorUserId;
    private Long doctorDeptId;
    private OffsetDateTime adoptedAt;
    private Long hisOrderId;
    private Long hisPrescriptionId;
    private String hisCallbackPayload;
    private String callbackHmac;
    private String ipHash;
    private OffsetDateTime createdAt;
}

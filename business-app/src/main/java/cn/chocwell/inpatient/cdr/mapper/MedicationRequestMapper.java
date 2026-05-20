package cn.chocwell.inpatient.cdr.mapper;

import cn.chocwell.inpatient.cdr.entity.MedicationRequest;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;

@Mapper
public interface MedicationRequestMapper extends BaseMapper<MedicationRequest> {
    List<Map<String, Object>> selectByPatient(@Param("patientId") Long patientId,
                                              @Param("from") OffsetDateTime from,
                                              @Param("to") OffsetDateTime to,
                                              @Param("isActive") Boolean isActive,
                                              @Param("isAntibiotic") Boolean isAntibiotic,
                                              @Param("isHighRisk") Boolean isHighRisk);
}

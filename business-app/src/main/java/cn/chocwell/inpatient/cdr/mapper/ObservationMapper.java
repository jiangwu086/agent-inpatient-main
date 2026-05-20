package cn.chocwell.inpatient.cdr.mapper;

import cn.chocwell.inpatient.cdr.entity.Observation;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.OffsetDateTime;
import java.util.List;

@Mapper
public interface ObservationMapper extends BaseMapper<Observation> {
    /** 按时间段 + category（vital_sign / lab / imaging） */
    List<Observation> selectByPatientWindow(@Param("patientId") Long patientId,
                                            @Param("category") String category,
                                            @Param("code") String code,
                                            @Param("from") OffsetDateTime from,
                                            @Param("to") OffsetDateTime to,
                                            @Param("limit") Integer limit);
}

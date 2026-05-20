package cn.chocwell.inpatient.cdr.mapper;

import cn.chocwell.inpatient.cdr.entity.DiagnosticReport;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.OffsetDateTime;
import java.util.List;

@Mapper
public interface DiagnosticReportMapper extends BaseMapper<DiagnosticReport> {
    List<DiagnosticReport> selectByPatientWindow(@Param("patientId") Long patientId,
                                                 @Param("category") String category,
                                                 @Param("from") OffsetDateTime from,
                                                 @Param("to") OffsetDateTime to);
}

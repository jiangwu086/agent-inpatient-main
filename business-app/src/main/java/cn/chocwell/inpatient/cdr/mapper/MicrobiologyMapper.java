package cn.chocwell.inpatient.cdr.mapper;

import cn.chocwell.inpatient.cdr.entity.Microbiology;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.OffsetDateTime;
import java.util.List;

@Mapper
public interface MicrobiologyMapper extends BaseMapper<Microbiology> {
    List<Microbiology> selectByPatientWindow(@Param("patientId") Long patientId,
                                             @Param("from") OffsetDateTime from,
                                             @Param("to") OffsetDateTime to);
}

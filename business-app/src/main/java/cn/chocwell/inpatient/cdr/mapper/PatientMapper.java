package cn.chocwell.inpatient.cdr.mapper;

import cn.chocwell.inpatient.cdr.entity.Patient;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.Map;

@Mapper
public interface PatientMapper extends BaseMapper<Patient> {
    IPage<Map<String, Object>> selectPatientPage(IPage<Map<String, Object>> page,
                                                 @Param("q") String q,
                                                 @Param("deptId") Long deptId,
                                                 @Param("ward") String ward,
                                                 @Param("risk") String risk,
                                                 @Param("tag") String tag);

    Map<String, Object> selectPatientCard(@Param("id") Long id);
}

package cn.chocwell.inpatient.his.mapper;

import cn.chocwell.inpatient.his.entity.PrescriptionSignoff;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface PrescriptionSignoffMapper extends BaseMapper<PrescriptionSignoff> {

    /** 写入 ai_finding_json（JSONB），由 XML 手工实现以 CAST AS JSONB */
    int insertWithJson(@Param("e") PrescriptionSignoff e);

    /** 更新 ai_finding_json */
    int updateAiFindingJson(@Param("id") Long id, @Param("json") String json);
}

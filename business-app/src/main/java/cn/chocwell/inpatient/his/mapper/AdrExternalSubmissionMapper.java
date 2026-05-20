package cn.chocwell.inpatient.his.mapper;

import cn.chocwell.inpatient.his.entity.AdrExternalSubmission;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface AdrExternalSubmissionMapper extends BaseMapper<AdrExternalSubmission> {

    int insertWithJson(@Param("e") AdrExternalSubmission e);

    int updateAckPayload(@Param("id") Long id, @Param("payload") String payload);
}

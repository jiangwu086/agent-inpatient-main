package cn.chocwell.inpatient.cohort.mapper;

import cn.chocwell.inpatient.cohort.entity.Cohort;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.LinkedHashMap;

@Mapper
public interface CohortMapper extends BaseMapper<Cohort> {

    IPage<LinkedHashMap<String, Object>> selectCohortPage(Page<LinkedHashMap<String, Object>> page,
                                                          @Param("type") String type,
                                                          @Param("visibility") String visibility,
                                                          @Param("ownerId") Long ownerId,
                                                          @Param("q") String q);

    LinkedHashMap<String, Object> selectCohortDetail(@Param("id") Long id);

    int insertCohortWithJson(@Param("e") Cohort e);

    int updateCohortJson(@Param("id") Long id,
                         @Param("filterJson") String filterJson,
                         @Param("riskDistJson") String riskDistJson);

    int incrementSubscriberCount(@Param("id") Long id, @Param("delta") int delta);

    int incrementAgentRunCount(@Param("id") Long id);

    int updateMemberStats(@Param("id") Long id,
                          @Param("count") int count,
                          @Param("riskDistJson") String riskDistJson,
                          @Param("at") java.time.OffsetDateTime at);
}

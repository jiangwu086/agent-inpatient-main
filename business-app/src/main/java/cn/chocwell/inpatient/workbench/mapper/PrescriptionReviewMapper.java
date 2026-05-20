package cn.chocwell.inpatient.workbench.mapper;

import cn.chocwell.inpatient.workbench.entity.PrescriptionReview;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.OffsetDateTime;
import java.util.Map;

@Mapper
public interface PrescriptionReviewMapper extends BaseMapper<PrescriptionReview> {
    IPage<Map<String, Object>> selectReviewPage(IPage<Map<String, Object>> page,
                                                @Param("status") String status,
                                                @Param("risk") String risk,
                                                @Param("deptId") Long deptId,
                                                @Param("reviewerId") Long reviewerId,
                                                @Param("from") OffsetDateTime from,
                                                @Param("to") OffsetDateTime to,
                                                @Param("q") String q);

    Map<String, Object> selectReviewDetail(@Param("id") Long id);
}

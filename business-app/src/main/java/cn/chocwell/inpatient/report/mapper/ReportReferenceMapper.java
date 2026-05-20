package cn.chocwell.inpatient.report.mapper;

import cn.chocwell.inpatient.report.entity.ReportReference;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface ReportReferenceMapper extends BaseMapper<ReportReference> {

    List<ReportReference> listByReport(@Param("reportId") Long reportId);
}

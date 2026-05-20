package cn.chocwell.inpatient.report.mapper;

import cn.chocwell.inpatient.report.entity.ReportSection;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface ReportSectionMapper extends BaseMapper<ReportSection> {

    List<ReportSection> listByReport(@Param("reportId") Long reportId);

    int deleteByReport(@Param("reportId") Long reportId);

    int insertSection(@Param("s") ReportSection s);
}

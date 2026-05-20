package cn.chocwell.inpatient.report.mapper;

import cn.chocwell.inpatient.report.entity.Report;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.LinkedHashMap;

@Mapper
public interface ReportMapper extends BaseMapper<Report> {

    IPage<LinkedHashMap<String, Object>> selectReportPage(Page<LinkedHashMap<String, Object>> page,
                                                          @Param("type") String type,
                                                          @Param("status") String status,
                                                          @Param("deptId") Long deptId,
                                                          @Param("patientId") Long patientId,
                                                          @Param("cohortId") Long cohortId,
                                                          @Param("q") String q);

    int insertWithJson(@Param("e") Report e);

    int incrementView(@Param("id") Long id);

    int incrementDownload(@Param("id") Long id);
}

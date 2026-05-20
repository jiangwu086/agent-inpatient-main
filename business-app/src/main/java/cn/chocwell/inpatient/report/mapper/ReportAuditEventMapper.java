package cn.chocwell.inpatient.report.mapper;

import cn.chocwell.inpatient.report.entity.ReportAuditEvent;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface ReportAuditEventMapper extends BaseMapper<ReportAuditEvent> {

    List<ReportAuditEvent> listByReport(@Param("reportId") Long reportId);

    int insertEvent(@Param("e") ReportAuditEvent e);
}

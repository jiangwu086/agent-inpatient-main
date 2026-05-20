package cn.chocwell.inpatient.workbench.mapper;

import cn.chocwell.inpatient.workbench.entity.MonitoringTask;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.Map;

@Mapper
public interface MonitoringTaskMapper extends BaseMapper<MonitoringTask> {
    IPage<Map<String, Object>> selectTaskPage(IPage<Map<String, Object>> page,
                                              @Param("status") String status,
                                              @Param("risk") String risk,
                                              @Param("type") String type,
                                              @Param("assignedTo") Long assignedTo,
                                              @Param("deptId") Long deptId);
}

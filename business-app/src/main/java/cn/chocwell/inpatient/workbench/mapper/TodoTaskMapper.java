package cn.chocwell.inpatient.workbench.mapper;

import cn.chocwell.inpatient.workbench.entity.TodoTask;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.Map;

@Mapper
public interface TodoTaskMapper extends BaseMapper<TodoTask> {
    /** 聚合查询：从多源 UNION 出待办（B2 首版直接读 wb_todo_task；B6 加物化视图） */
    IPage<Map<String, Object>> selectTodoPage(IPage<Map<String, Object>> page,
                                              @Param("type") String type,
                                              @Param("origin") String origin,
                                              @Param("deptId") Long deptId,
                                              @Param("risk") String risk,
                                              @Param("status") String status,
                                              @Param("assignedTo") Long assignedTo,
                                              @Param("slaWithinHours") Integer slaWithinHours);

    /** 自带 JSONB CAST 的插入 */
    int insertWithJson(@Param("t") TodoTask t);

    int archiveTask(@Param("source") String source,
                    @Param("taskId") Long taskId,
                    @Param("archivedBy") Long archivedBy);

    int restoreTask(@Param("source") String source,
                    @Param("taskId") Long taskId);
}

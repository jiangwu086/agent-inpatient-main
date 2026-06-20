package cn.chocwell.inpatient.skill.mapper;

import cn.chocwell.inpatient.skill.entity.SkillInvocation;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.OffsetDateTime;
import java.util.Map;

@Mapper
public interface SkillInvocationMapper extends BaseMapper<SkillInvocation> {
    int insertFull(@Param("i") SkillInvocation invocation);

    IPage<Map<String, Object>> selectInvocationPage(IPage<Map<String, Object>> page,
                                                    @Param("skillId") Long skillId,
                                                    @Param("status") String status,
                                                    @Param("from") OffsetDateTime from,
                                                    @Param("to") OffsetDateTime to);
}

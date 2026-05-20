package cn.chocwell.inpatient.skill.mapper;

import cn.chocwell.inpatient.skill.entity.Skill;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.Map;

@Mapper
public interface SkillMapper extends BaseMapper<Skill> {
    IPage<Map<String, Object>> selectSkillPage(IPage<Map<String, Object>> page,
                                               @Param("q") String q,
                                               @Param("category") String category,
                                               @Param("status") String status);

    Map<String, Object> selectSkillDetail(@Param("id") Long id);

    int insertSkill(Skill s);

    int updateSkill(Skill s);
}

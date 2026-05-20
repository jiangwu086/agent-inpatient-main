package cn.chocwell.inpatient.cdr.mapper;

import cn.chocwell.inpatient.cdr.entity.Condition;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;

@Mapper
public interface ConditionMapper extends BaseMapper<Condition> {
}

package cn.chocwell.inpatient.audit.mapper;

import cn.chocwell.inpatient.audit.entity.DataAccessLog;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;

@Mapper
public interface DataAccessLogMapper extends BaseMapper<DataAccessLog> {
    int insertAccess(DataAccessLog entity);
}

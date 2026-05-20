package cn.chocwell.inpatient.message.mapper;

import cn.chocwell.inpatient.message.entity.Message;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;
import java.util.Map;

@Mapper
public interface MessageMapper extends BaseMapper<Message> {

    List<Map<String, Object>> selectUnreadCountByCategory(@Param("recipientId") Long recipientId);
}

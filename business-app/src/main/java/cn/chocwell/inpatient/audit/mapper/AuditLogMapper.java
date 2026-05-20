package cn.chocwell.inpatient.audit.mapper;

import cn.chocwell.inpatient.audit.entity.AuditLogEntity;
import com.baomidou.mybatisplus.core.conditions.Wrapper;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.baomidou.mybatisplus.core.metadata.IPage;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface AuditLogMapper extends BaseMapper<AuditLogEntity> {
    int insertAuditLog(AuditLogEntity entity);

    IPage<AuditLogEntity> selectAuditPage(IPage<AuditLogEntity> page,
                                          @Param(com.baomidou.mybatisplus.core.toolkit.Constants.WRAPPER) Wrapper<AuditLogEntity> wrapper);
}

package cn.chocwell.inpatient.workbench.mapper;

import cn.chocwell.inpatient.workbench.entity.AntibioticSpecialApproval;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;

@Mapper
public interface AntibioticSpecialApprovalMapper extends BaseMapper<AntibioticSpecialApproval> {
    /** 插入审批（approval_chain_json CAST AS JSONB） */
    int insertApproval(AntibioticSpecialApproval entity);

    /** 更新审批链 JSON */
    int updateApprovalChain(AntibioticSpecialApproval entity);
}

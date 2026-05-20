package cn.chocwell.inpatient.his.mapper;

import cn.chocwell.inpatient.his.entity.BillingCharge;
import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDate;

@Mapper
public interface BillingChargeMapper extends BaseMapper<BillingCharge> {

    /**
     * 统计某 encounter 在指定区间已累计金额（cents）。
     * 排除当前 id（更新场景）以及已 dead。
     */
    Long sumAccumulatedCents(@Param("encounterId") Long encounterId,
                             @Param("from") LocalDate from,
                             @Param("to") LocalDate to);
}

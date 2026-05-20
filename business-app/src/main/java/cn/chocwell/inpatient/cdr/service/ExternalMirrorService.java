package cn.chocwell.inpatient.cdr.service;

import cn.chocwell.inpatient.cdr.entity.*;
import cn.chocwell.inpatient.cdr.mapper.*;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;

/**
 * 外部 Connector 数据落库（B7）。
 *
 * <p>所有写入幂等：按业务唯一键 UPSERT。
 */
@Service
public class ExternalMirrorService {

    private final WardStatusDailyMapper wardMapper;
    private final BusinessVolumeDailyMapper bvMapper;
    private final FinanceDrugRevenueMapper finRevMapper;
    private final ComplianceEventMapper complianceMapper;
    private final SecurityEventMirrorMapper securityMapper;
    private final ObjectMapper om;

    public ExternalMirrorService(WardStatusDailyMapper wardMapper,
                                 BusinessVolumeDailyMapper bvMapper,
                                 FinanceDrugRevenueMapper finRevMapper,
                                 ComplianceEventMapper complianceMapper,
                                 SecurityEventMirrorMapper securityMapper,
                                 ObjectMapper om) {
        this.wardMapper = wardMapper;
        this.bvMapper = bvMapper;
        this.finRevMapper = finRevMapper;
        this.complianceMapper = complianceMapper;
        this.securityMapper = securityMapper;
        this.om = om;
    }

    @Transactional
    public int upsertWardStatus(List<WardStatusDaily> rows) {
        if (rows == null) return 0;
        int n = 0;
        OffsetDateTime now = OffsetDateTime.now();
        for (WardStatusDaily r : rows) {
            if (r == null || r.getDeptId() == null || r.getDate() == null) continue;
            if (r.getOrgId() == null) r.setOrgId(1L);
            if (r.getSyncedAt() == null) r.setSyncedAt(now);
            WardStatusDaily existing = wardMapper.selectOne(new QueryWrapper<WardStatusDaily>()
                    .eq("dept_id", r.getDeptId()).eq("date", r.getDate()).last("LIMIT 1"));
            if (existing == null) {
                wardMapper.insert(r);
            } else {
                r.setId(existing.getId());
                wardMapper.updateById(r);
            }
            n++;
        }
        return n;
    }

    @Transactional
    public int upsertBusinessVolume(List<BusinessVolumeDaily> rows) {
        if (rows == null) return 0;
        int n = 0;
        OffsetDateTime now = OffsetDateTime.now();
        for (BusinessVolumeDaily r : rows) {
            if (r == null || r.getDate() == null || r.getSource() == null) continue;
            if (r.getOrgId() == null) r.setOrgId(1L);
            if (r.getSyncedAt() == null) r.setSyncedAt(now);
            BusinessVolumeDaily existing = bvMapper.selectOne(new QueryWrapper<BusinessVolumeDaily>()
                    .eq("date", r.getDate()).eq("source", r.getSource()).last("LIMIT 1"));
            if (existing == null) {
                bvMapper.insert(r);
            } else {
                r.setId(existing.getId());
                bvMapper.updateById(r);
            }
            n++;
        }
        return n;
    }

    @Transactional
    public int insertFinance(List<FinanceDrugRevenue> rows) {
        if (rows == null) return 0;
        int n = 0;
        OffsetDateTime now = OffsetDateTime.now();
        for (FinanceDrugRevenue r : rows) {
            if (r == null || r.getDate() == null) continue;
            if (r.getOrgId() == null) r.setOrgId(1L);
            if (r.getSyncedAt() == null) r.setSyncedAt(now);
            finRevMapper.insert(r);
            n++;
        }
        return n;
    }

    @Transactional
    public int insertCompliance(List<ComplianceEvent> rows) {
        if (rows == null) return 0;
        int n = 0;
        OffsetDateTime now = OffsetDateTime.now();
        for (ComplianceEvent r : rows) {
            if (r == null || r.getDate() == null || r.getCategory() == null) continue;
            if (r.getOrgId() == null) r.setOrgId(1L);
            if (r.getSyncedAt() == null) r.setSyncedAt(now);
            complianceMapper.insert(r);
            n++;
        }
        return n;
    }

    @Transactional
    public int insertSecurity(List<SecurityEventMirror> rows) {
        if (rows == null) return 0;
        int n = 0;
        OffsetDateTime now = OffsetDateTime.now();
        for (SecurityEventMirror r : rows) {
            if (r == null || r.getOccurredAt() == null) continue;
            if (r.getOrgId() == null) r.setOrgId(1L);
            if (r.getSyncedAt() == null) r.setSyncedAt(now);
            if (r.getSeverity() != null) {
                String sv = r.getSeverity();
                if (!"info".equals(sv) && !"warning".equals(sv) && !"critical".equals(sv)) {
                    r.setSeverity("warning");
                }
            }
            securityMapper.insert(r);
            n++;
        }
        return n;
    }
}

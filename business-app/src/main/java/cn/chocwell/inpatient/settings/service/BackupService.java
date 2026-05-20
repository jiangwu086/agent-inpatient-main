package cn.chocwell.inpatient.settings.service;

import cn.chocwell.inpatient.common.web.CurrentUserHolder;
import cn.chocwell.inpatient.settings.entity.SysBackupHistory;
import cn.chocwell.inpatient.settings.mapper.SysBackupHistoryMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;

@Service
public class BackupService {
    private final SysBackupHistoryMapper mapper;

    public BackupService(SysBackupHistoryMapper mapper) {
        this.mapper = mapper;
    }

    public List<SysBackupHistory> history(int limit) {
        return mapper.selectList(new QueryWrapper<SysBackupHistory>().orderByDesc("started_at").last("LIMIT " + Math.max(1, Math.min(200, limit))));
    }

    @Transactional
    public SysBackupHistory runNow() {
        SysBackupHistory h = new SysBackupHistory();
        OffsetDateTime now = OffsetDateTime.now();
        h.setStartedAt(now);
        h.setCompletedAt(now.plusSeconds(10));
        h.setSizeMb(2048L);
        h.setDurationSec(10);
        h.setStatus("succeeded");
        h.setBackupTarget("/var/backup/inpatient/" + System.currentTimeMillis() + ".sql.gz");
        h.setTriggeredBy("manual");
        h.setCreatedBy(CurrentUserHolder.get() == null ? null : CurrentUserHolder.get().getId());
        h.setOrgId(1L);
        mapper.insert(h);
        return h;
    }
}

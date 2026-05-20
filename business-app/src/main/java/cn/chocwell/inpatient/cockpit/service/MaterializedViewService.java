package cn.chocwell.inpatient.cockpit.service;

import cn.chocwell.inpatient.cockpit.mapper.CockpitDirectorMapper;
import cn.chocwell.inpatient.cockpit.mapper.CockpitHospitalMapper;
import cn.chocwell.inpatient.cockpit.mapper.CockpitOperationsMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * 物化视图刷新封装。CONCURRENTLY 模式不会阻塞读，失败降级到全量。
 */
@Service
public class MaterializedViewService {
    private static final Logger log = LoggerFactory.getLogger(MaterializedViewService.class);

    private final CockpitDirectorMapper directorMapper;
    private final CockpitHospitalMapper hospitalMapper;
    private final CockpitOperationsMapper operationsMapper;
    private final CockpitService cockpitService;

    public MaterializedViewService(CockpitDirectorMapper directorMapper,
                                   CockpitHospitalMapper hospitalMapper,
                                   CockpitOperationsMapper operationsMapper,
                                   CockpitService cockpitService) {
        this.directorMapper = directorMapper;
        this.hospitalMapper = hospitalMapper;
        this.operationsMapper = operationsMapper;
        this.cockpitService = cockpitService;
    }

    public Map<String, Object> refreshAll(boolean concurrent) {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("startedAt", OffsetDateTime.now().toString());
        result.put("director", refreshOne("director", concurrent, directorMapper::refreshConcurrently, directorMapper::refreshFull));
        result.put("hospital", refreshOne("hospital", concurrent, hospitalMapper::refreshConcurrently, hospitalMapper::refreshFull));
        result.put("operations", refreshOne("operations", concurrent, operationsMapper::refreshConcurrently, operationsMapper::refreshFull));
        result.put("finishedAt", OffsetDateTime.now().toString());
        // 失效缓存
        cockpitService.invalidateCache();
        return result;
    }

    private String refreshOne(String name, boolean concurrent, Runnable conc, Runnable full) {
        try {
            if (concurrent) {
                conc.run();
                return "ok-concurrent";
            } else {
                full.run();
                return "ok-full";
            }
        } catch (Exception e) {
            log.warn("REFRESH mv_{} concurrent failed: {}, fallback to full", name, e.getMessage());
            try {
                full.run();
                return "ok-full-fallback";
            } catch (Exception e2) {
                log.error("REFRESH mv_{} full failed: {}", name, e2.getMessage());
                return "failed: " + e2.getMessage();
            }
        }
    }
}

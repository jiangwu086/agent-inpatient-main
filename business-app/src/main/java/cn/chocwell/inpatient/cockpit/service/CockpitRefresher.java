package cn.chocwell.inpatient.cockpit.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * 物化视图周期 refresh（合同 ADR D17）。
 * - 每 1 小时 CONCURRENTLY refresh
 * - 凌晨 2 点全量 rebuild（无并发约束）
 */
@Component
public class CockpitRefresher {
    private static final Logger log = LoggerFactory.getLogger(CockpitRefresher.class);

    private final MaterializedViewService mvService;

    public CockpitRefresher(MaterializedViewService mvService) {
        this.mvService = mvService;
    }

    @Scheduled(fixedDelay = 3_600_000L, initialDelay = 60_000L)
    public void hourly() {
        log.info("[cockpit] hourly REFRESH CONCURRENTLY start");
        var r = mvService.refreshAll(true);
        log.info("[cockpit] hourly REFRESH done: {}", r);
    }

    @Scheduled(cron = "0 0 2 * * ?")
    public void nightly() {
        log.info("[cockpit] nightly full REFRESH start");
        var r = mvService.refreshAll(false);
        log.info("[cockpit] nightly REFRESH done: {}", r);
    }
}

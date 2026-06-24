package cn.chocwell.inpatient.connector.runtime;

import cn.chocwell.inpatient.connector.entity.ConnectorEndpoint;
import cn.chocwell.inpatient.connector.mapper.ConnectorEndpointMapper;
import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.scheduling.support.CronExpression;
import org.springframework.stereotype.Component;

import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;

/**
 * 定时调度器（Phase 1）：每分钟扫描启用的 endpoint，按 cron 决定是否到点。
 *
 * 简化策略（Phase 1 够用）：
 *   - 每 60 秒触发一次扫描
 *   - 比较 endpoint.last_pulled_at + cron 下一次触发时间 ≤ now → 执行
 *   - 无 cron 的 endpoint 不自动跑（手动 _run）
 *
 * Phase 2/3 升级方向：
 *   - 切 Quartz 集群锁，多实例只跑一份
 *   - 按 endpoint 维度并发控制
 *   - 失败自动重试 + 死信
 */
@Component
public class ConnectorEndpointScheduler {
    private static final Logger log = LoggerFactory.getLogger(ConnectorEndpointScheduler.class);
    private final ConnectorEndpointMapper endpointMapper;
    private final EndpointExecutor executor;

    public ConnectorEndpointScheduler(ConnectorEndpointMapper endpointMapper, EndpointExecutor executor) {
        this.endpointMapper = endpointMapper;
        this.executor = executor;
    }

    @Scheduled(fixedDelay = 60_000L, initialDelay = 30_000L)
    public void tick() {
        QueryWrapper<ConnectorEndpoint> qw = new QueryWrapper<ConnectorEndpoint>()
            .eq("enabled", true)
            .isNotNull("schedule_cron")
            .ne("schedule_cron", "");
        List<ConnectorEndpoint> all = endpointMapper.selectList(qw);
        OffsetDateTime now = OffsetDateTime.now();
        for (ConnectorEndpoint ep : all) {
            try {
                if (!dueNow(ep, now)) continue;
                log.info("[scheduler] running endpoint #{} ({}) cron={}", ep.getId(), ep.getName(), ep.getScheduleCron());
                executor.execute(ep.getId(), false);
            } catch (Exception e) {
                log.warn("[scheduler] endpoint #{} failed: {}", ep.getId(), e.getMessage());
            }
        }
    }

    private boolean dueNow(ConnectorEndpoint ep, OffsetDateTime now) {
        try {
            CronExpression cron = CronExpression.parse(ep.getScheduleCron());
            OffsetDateTime base = ep.getLastPulledAt() == null
                ? now.minus(1, ChronoUnit.DAYS)
                : ep.getLastPulledAt();
            var next = cron.next(base);
            return next != null && !next.isAfter(now);
        } catch (Exception e) {
            log.warn("[scheduler] invalid cron `{}` on endpoint #{}: {}", ep.getScheduleCron(), ep.getId(), e.getMessage());
            return false;
        }
    }
}

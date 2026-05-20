package cn.chocwell.inpatient.his.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.OffsetDateTime;
import java.util.Arrays;
import java.util.List;

/**
 * 重试策略：5 次 + 指数退避（1min / 5min / 30min / 2h / 12h）。
 * 配置驱动：chocwell.his.push-retry-max + chocwell.his.push-retry-intervals-sec
 */
@Component
public class HisRetryPolicy {

    private final int maxRetries;
    private final List<Integer> intervalsSec;

    public HisRetryPolicy(
            @Value("${chocwell.his.push-retry-max:5}") int maxRetries,
            @Value("${chocwell.his.push-retry-intervals-sec:60,300,1800,7200,43200}") String intervalsCsv) {
        this.maxRetries = maxRetries;
        this.intervalsSec = parseIntervals(intervalsCsv);
    }

    public int getMaxRetries() {
        return maxRetries;
    }

    public List<Integer> getIntervalsSec() {
        return intervalsSec;
    }

    /** 给定当前重试次数（即将进入第 N 次），返回下次执行时间 */
    public OffsetDateTime computeNextRetryAt(int currentRetryCount) {
        int idx = Math.min(currentRetryCount, intervalsSec.size() - 1);
        if (idx < 0) idx = 0;
        return OffsetDateTime.now().plusSeconds(intervalsSec.get(idx));
    }

    /** 是否已应进入死信 */
    public boolean shouldGoDead(int retryCount) {
        return retryCount >= maxRetries;
    }

    static List<Integer> parseIntervals(String csv) {
        if (csv == null || csv.isBlank()) {
            return Arrays.asList(60, 300, 1800, 7200, 43200);
        }
        return Arrays.stream(csv.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .map(Integer::parseInt)
                .toList();
    }
}

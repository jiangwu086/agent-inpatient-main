package cn.chocwell.inpatient.common.util;

import org.springframework.stereotype.Component;

import java.security.SecureRandom;
import java.util.concurrent.atomic.AtomicLong;

/**
 * 雪花 ID 生成器（简化版）：
 * - 41 位毫秒级时间戳（自定义 epoch 2024-01-01）
 * - 10 位机器位（从环境变量 WORKER_ID 取，缺省随机）
 * - 12 位序列
 * 单线程同毫秒最多 4096，跨进程冲突概率低；私有化场景一般 1-2 实例足够。
 */
@Component
public class IdGenerator {
    private static final long EPOCH = 1704067200000L; // 2024-01-01 UTC
    private static final long WORKER_ID_BITS = 10L;
    private static final long SEQUENCE_BITS = 12L;
    private static final long MAX_WORKER_ID = (1L << WORKER_ID_BITS) - 1;
    private static final long MAX_SEQUENCE = (1L << SEQUENCE_BITS) - 1;
    private static final long WORKER_SHIFT = SEQUENCE_BITS;
    private static final long TIMESTAMP_SHIFT = SEQUENCE_BITS + WORKER_ID_BITS;

    private final long workerId;
    private long lastTimestamp = -1L;
    private final AtomicLong sequence = new AtomicLong(0);

    public IdGenerator() {
        String env = System.getenv("WORKER_ID");
        long w;
        try {
            w = env == null ? new SecureRandom().nextInt((int) MAX_WORKER_ID + 1) : Long.parseLong(env);
        } catch (NumberFormatException e) {
            w = 0L;
        }
        this.workerId = Math.max(0, Math.min(MAX_WORKER_ID, w));
    }

    public synchronized long nextId() {
        long now = System.currentTimeMillis();
        if (now < lastTimestamp) {
            now = lastTimestamp;
        }
        long seq;
        if (now == lastTimestamp) {
            seq = sequence.incrementAndGet() & MAX_SEQUENCE;
            if (seq == 0) {
                while (now <= lastTimestamp) {
                    now = System.currentTimeMillis();
                }
            }
        } else {
            sequence.set(0L);
            seq = 0L;
        }
        lastTimestamp = now;
        return ((now - EPOCH) << TIMESTAMP_SHIFT) | (workerId << WORKER_SHIFT) | seq;
    }
}

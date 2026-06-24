-- V50: 把 raw_event 月分区铺到 2027-06，避免运行期写入因为分区缺失被拒
--      生产侧需配合定时任务（pg_partman 或我们自己的 Spring scheduler）持续滚动
DO $$
DECLARE
    start_month DATE := DATE '2026-07-01';
    end_month   DATE := DATE '2027-07-01';
    cur DATE := start_month;
    nxt DATE;
    part_name TEXT;
BEGIN
    WHILE cur < end_month LOOP
        nxt := (cur + INTERVAL '1 month')::date;
        part_name := 'raw_event_' || TO_CHAR(cur, 'YYYY_MM');
        IF NOT EXISTS (SELECT 1 FROM pg_class WHERE relname = part_name) THEN
            EXECUTE format(
                'CREATE TABLE %I PARTITION OF raw_event FOR VALUES FROM (%L) TO (%L);',
                part_name, cur, nxt
            );
        END IF;
        cur := nxt;
    END LOOP;
END$$;

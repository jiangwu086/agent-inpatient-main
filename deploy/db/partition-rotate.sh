#!/usr/bin/env bash
# partition-rotate.sh - audit_log 表月度分区滚动
# 用法: ./partition-rotate.sh
#
# 行为:
#   1. 创建下个月的分区表（如不存在）
#   2. 创建下下月分区（预留缓冲）
#   3. 对 24 个月以前的分区做 DETACH（不删除，便于归档外存）
#
# 前置: audit_log 必须按 created_at RANGE 分区，主表 schema:
#   CREATE TABLE audit_log (
#       id BIGSERIAL,
#       created_at TIMESTAMPTZ NOT NULL,
#       ...
#   ) PARTITION BY RANGE (created_at);

set -euo pipefail

PG_CONTAINER="${PG_CONTAINER:-inpatient-postgres}"
PG_DB="${PG_DB:-inpatient}"
PG_USER="${PG_USER:-inpatient}"
TABLE="${TABLE:-audit_log}"
DETACH_AFTER_MONTHS="${DETACH_AFTER_MONTHS:-24}"

# ---- 工具：计算 YYYY-MM-01 ----
month_start() {
    local offset="$1"   # 月偏移，0=本月，1=下月
    if date -v +1m '+%Y' >/dev/null 2>&1; then
        # macOS / BSD date
        date -v "+${offset}m" -v 1d '+%Y-%m-01'
    else
        # GNU date
        date -d "$(date +%Y-%m-01) +${offset} month" '+%Y-%m-01'
    fi
}

psql_exec() {
    docker exec -e PGPASSWORD="${DB_PASSWORD:-inpatient_dev_pwd}" "${PG_CONTAINER}" \
        psql -U "${PG_USER}" -d "${PG_DB}" -v ON_ERROR_STOP=1 "$@"
}

ensure_partition() {
    local start="$1"     # 2026-06-01
    local end="$2"       # 2026-07-01
    local part_name="${TABLE}_$(echo "$start" | tr -d '-' | cut -c1-6)"   # audit_log_202606
    echo "[$(date '+%F %T')] ensure partition ${part_name} [${start}, ${end})"
    psql_exec -c "
        CREATE TABLE IF NOT EXISTS ${part_name}
            PARTITION OF ${TABLE}
            FOR VALUES FROM ('${start}') TO ('${end}');
        CREATE INDEX IF NOT EXISTS idx_${part_name}_created_at
            ON ${part_name}(created_at);
    "
}

# 下月、下下月分区
for off in 1 2; do
    START="$(month_start $off)"
    END="$(month_start $((off+1)))"
    ensure_partition "$START" "$END"
done

# DETACH 24 个月以前的分区（保留物理表，由人工归档/导出后再 DROP）
echo "[$(date '+%F %T')] 列出可 DETACH 的旧分区（>${DETACH_AFTER_MONTHS} 个月）"
CUTOFF="$(month_start "-${DETACH_AFTER_MONTHS}")"
psql_exec -tA -c "
    SELECT child.relname
    FROM pg_inherits
    JOIN pg_class parent  ON pg_inherits.inhparent = parent.oid
    JOIN pg_class child   ON pg_inherits.inhrelid  = child.oid
    WHERE parent.relname = '${TABLE}'
      AND child.relname ~ '_[0-9]{6}\$'
      AND right(child.relname, 6) < to_char(date '${CUTOFF}', 'YYYYMM');
" | while read -r old; do
    [[ -z "$old" ]] && continue
    echo "  DETACH ${old}（人工确认后请手动归档并 DROP）"
    psql_exec -c "ALTER TABLE ${TABLE} DETACH PARTITION ${old};" || true
done

echo "完成"

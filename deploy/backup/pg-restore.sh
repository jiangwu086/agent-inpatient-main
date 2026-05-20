#!/usr/bin/env bash
# pg-restore.sh - 从全量备份恢复 PostgreSQL
# 用法: ./pg-restore.sh <backup-file.dump.gz>
#       ./pg-restore.sh --latest        # 自动选最新备份
#       ./pg-restore.sh --drill         # 恢复演练：恢复到临时库 inpatient_drill，验证后丢弃
#
# WARN: 直接恢复会 DROP & 重建当前 inpatient 库，仅用于灾难恢复
# 必须先停 business-app:
#   docker compose stop business-app
# 恢复完成再启动:
#   docker compose start business-app

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"

PG_CONTAINER="${PG_CONTAINER:-inpatient-postgres}"
PG_DB="${PG_DB:-inpatient}"
PG_USER="${PG_USER:-inpatient}"
BACKUP_DIR="${BACKUP_DIR:-${PROJECT_ROOT}/backups/pg}"

usage() {
    cat <<EOF
用法: $0 <backup-file.dump.gz> [--drill]
     $0 --latest [--drill]

参数:
  <file>     指定备份文件路径
  --latest   自动选用 BACKUP_DIR 内最新的备份
  --drill    演练模式：恢复到 ${PG_DB}_drill 临时库，验证后丢弃

恢复演练步骤（每月至少 1 次）:
  1. ./pg-restore.sh --latest --drill
  2. docker exec -it ${PG_CONTAINER} psql -U ${PG_USER} -d ${PG_DB}_drill -c '\dt'
  3. 抽样校验关键表行数与生产对比
  4. docker exec ${PG_CONTAINER} dropdb -U ${PG_USER} ${PG_DB}_drill
EOF
    exit 1
}

[[ $# -lt 1 ]] && usage

DRILL=false
BACKUP_FILE=""
for arg in "$@"; do
    case "$arg" in
        --drill) DRILL=true ;;
        --latest)
            BACKUP_FILE="$(ls -1t "${BACKUP_DIR}"/inpatient_*.dump.gz 2>/dev/null | head -n1 || true)"
            [[ -z "$BACKUP_FILE" ]] && { echo "未找到备份"; exit 1; }
            ;;
        -*) usage ;;
        *)  BACKUP_FILE="$arg" ;;
    esac
done

[[ ! -f "$BACKUP_FILE" ]] && { echo "ERROR: 备份文件不存在: $BACKUP_FILE"; exit 1; }
gzip -t "$BACKUP_FILE" || { echo "ERROR: 备份文件损坏"; exit 2; }

if $DRILL; then
    TARGET_DB="${PG_DB}_drill"
    echo "[演练模式] 恢复到 ${TARGET_DB}"
else
    TARGET_DB="${PG_DB}"
    echo "[生产恢复] 将 DROP 并重建 ${TARGET_DB}"
    read -r -p "确认继续？输入 yes: " confirm
    [[ "$confirm" == "yes" ]] || { echo "已取消"; exit 0; }

    # 检查 business-app 是否已停
    if docker ps --format '{{.Names}}' | grep -q '^inpatient-business-app$'; then
        echo "ERROR: business-app 仍在运行，请先 docker compose stop business-app"
        exit 3
    fi
fi

echo "==> 拷贝备份到容器"
docker cp "$BACKUP_FILE" "${PG_CONTAINER}:/tmp/restore.dump.gz"

echo "==> 解压"
docker exec "${PG_CONTAINER}" sh -c 'gunzip -f /tmp/restore.dump.gz'

echo "==> 重建数据库 ${TARGET_DB}"
docker exec -e PGPASSWORD="${DB_PASSWORD:-inpatient_dev_pwd}" "${PG_CONTAINER}" \
    psql -U "${PG_USER}" -d postgres -c "DROP DATABASE IF EXISTS ${TARGET_DB};"
docker exec -e PGPASSWORD="${DB_PASSWORD:-inpatient_dev_pwd}" "${PG_CONTAINER}" \
    psql -U "${PG_USER}" -d postgres -c "CREATE DATABASE ${TARGET_DB} OWNER ${PG_USER};"

echo "==> pg_restore"
docker exec -e PGPASSWORD="${DB_PASSWORD:-inpatient_dev_pwd}" "${PG_CONTAINER}" \
    pg_restore -U "${PG_USER}" -d "${TARGET_DB}" --no-owner --no-acl -j 4 /tmp/restore.dump

echo "==> 清理临时文件"
docker exec "${PG_CONTAINER}" rm -f /tmp/restore.dump

echo "==> 校验"
docker exec -e PGPASSWORD="${DB_PASSWORD:-inpatient_dev_pwd}" "${PG_CONTAINER}" \
    psql -U "${PG_USER}" -d "${TARGET_DB}" -c "SELECT count(*) AS tables FROM information_schema.tables WHERE table_schema='public';"

if $DRILL; then
    echo "==> 演练完成。验证完后请删除:"
    echo "    docker exec ${PG_CONTAINER} dropdb -U ${PG_USER} ${TARGET_DB}"
else
    echo "==> 恢复完成。请重启 business-app:"
    echo "    docker compose start business-app"
fi

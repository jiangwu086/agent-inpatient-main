#!/usr/bin/env bash
# pg-backup.sh - PostgreSQL 全量备份脚本
# 用法: ./pg-backup.sh
# 行为:
#   1. pg_dump -Fc 全量备份（自定义二进制格式，恢复速度快）
#   2. gzip 压缩
#   3. 优先归档到 MinIO；若 MinIO 不可用则落本地 ./backups/
#   4. 本地保留 90 天，自动滚动清理

set -euo pipefail

# ============ 配置 ============
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"

PG_CONTAINER="${PG_CONTAINER:-inpatient-postgres}"
PG_DB="${PG_DB:-inpatient}"
PG_USER="${PG_USER:-inpatient}"

BACKUP_DIR="${BACKUP_DIR:-${PROJECT_ROOT}/backups/pg}"
RETENTION_DAYS="${RETENTION_DAYS:-90}"

# MinIO（可选）
MINIO_ENABLED="${MINIO_ENABLED:-false}"
MINIO_ENDPOINT="${MINIO_ENDPOINT:-http://minio:9000}"
MINIO_ACCESS_KEY="${MINIO_ACCESS_KEY:-}"
MINIO_SECRET_KEY="${MINIO_SECRET_KEY:-}"
MINIO_BUCKET="${MINIO_BUCKET:-inpatient-backup}"

TS="$(date +%Y%m%d_%H%M%S)"
BACKUP_FILE="${BACKUP_DIR}/inpatient_${TS}.dump.gz"
LOG_FILE="${BACKUP_DIR}/backup.log"

mkdir -p "${BACKUP_DIR}"

log() { echo "[$(date '+%F %T')] $*" | tee -a "${LOG_FILE}"; }

# ============ 0. 前置检查 ============
if ! docker ps --format '{{.Names}}' | grep -q "^${PG_CONTAINER}$"; then
    log "ERROR: postgres 容器 ${PG_CONTAINER} 未运行"
    exit 1
fi

# ============ 1. pg_dump ============
log "开始备份 ${PG_DB} -> ${BACKUP_FILE}"
START_TS=$(date +%s)

docker exec -e PGPASSWORD="${DB_PASSWORD:-inpatient_dev_pwd}" "${PG_CONTAINER}" \
    pg_dump -U "${PG_USER}" -d "${PG_DB}" -Fc --no-owner --no-acl \
    | gzip -9 > "${BACKUP_FILE}"

SIZE=$(du -h "${BACKUP_FILE}" | awk '{print $1}')
ELAPSED=$(( $(date +%s) - START_TS ))
log "pg_dump 完成: ${SIZE}, 耗时 ${ELAPSED}s"

# ============ 2. 校验 ============
if ! gzip -t "${BACKUP_FILE}"; then
    log "ERROR: 备份文件 gzip 校验失败"
    exit 2
fi

# 记录校验和
SHA="$(shasum -a 256 "${BACKUP_FILE}" | awk '{print $1}')"
echo "${SHA}  $(basename "${BACKUP_FILE}")" >> "${BACKUP_DIR}/SHA256SUMS"
log "SHA256: ${SHA}"

# ============ 3. 归档到 MinIO ============
if [[ "${MINIO_ENABLED}" == "true" ]]; then
    if command -v mc >/dev/null 2>&1; then
        log "上传 MinIO ${MINIO_BUCKET}"
        mc alias set inpatient "${MINIO_ENDPOINT}" "${MINIO_ACCESS_KEY}" "${MINIO_SECRET_KEY}" >/dev/null
        mc cp "${BACKUP_FILE}" "inpatient/${MINIO_BUCKET}/pg/$(basename "${BACKUP_FILE}")"
        log "MinIO 上传完成"
    else
        log "WARN: MINIO_ENABLED=true 但 mc 客户端未安装，跳过远程归档"
    fi
fi

# ============ 4. 滚动清理 ============
log "清理 ${RETENTION_DAYS} 天以前的备份"
find "${BACKUP_DIR}" -name 'inpatient_*.dump.gz' -mtime "+${RETENTION_DAYS}" -print -delete | tee -a "${LOG_FILE}"

log "备份完成: ${BACKUP_FILE}"
exit 0

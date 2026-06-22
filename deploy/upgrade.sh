#!/usr/bin/env bash
# upgrade.sh - 滚动升级到指定版本
# 用法: ./deploy/upgrade.sh <new-version>
#
# 流程:
#   1. pre-check：保存当前版本到 .state/previous_version
#   2. 触发一次备份（pg-backup.sh）
#   3. Flyway info 预览迁移（不应用）
#   4. docker compose pull <new-version>
#   5. docker compose up -d（保持 PG/Redis 不动）
#   6. 等 healthz；失败则提示运行 rollback.sh

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
cd "${PROJECT_ROOT}"

NEW_VERSION="${1:-}"
[[ -z "$NEW_VERSION" ]] && { echo "用法: $0 <new-version>"; exit 1; }

ENV_FILE="${PROJECT_ROOT}/.env.production"
[[ -f "${ENV_FILE}" ]] || { echo "ERROR: ${ENV_FILE} 不存在，请先 install.sh"; exit 1; }
set -a; source "${ENV_FILE}"; set +a

log() { echo "[$(date '+%F %T')] $*"; }

# ============ 1. 保存当前版本 ============
mkdir -p "${PROJECT_ROOT}/deploy/.state"
CUR_VERSION="$(cat "${PROJECT_ROOT}/deploy/.state/current_version" 2>/dev/null || echo "${VERSION:-unknown}")"
log "当前版本: ${CUR_VERSION}; 升级目标: ${NEW_VERSION}"
echo "${CUR_VERSION}" > "${PROJECT_ROOT}/deploy/.state/previous_version"

# ============ 2. 升级前备份 ============
log "触发升级前 PG 备份"
bash "${SCRIPT_DIR}/backup/pg-backup.sh" || { echo "备份失败，终止升级"; exit 2; }

# Redis snapshot
log "触发 Redis BGREWRITEAOF + BGSAVE"
docker exec inpatient-redis sh -c '
    if [ -n "$REDIS_PASSWORD" ]; then
        redis-cli -a "$REDIS_PASSWORD" BGREWRITEAOF
        redis-cli -a "$REDIS_PASSWORD" BGSAVE
    else
        redis-cli BGREWRITEAOF
        redis-cli BGSAVE
    fi
' || log "WARN: Redis 快照失败"

# ============ 3. Flyway info（预览） ============
log "预览 Flyway 迁移"
docker exec inpatient-business-app java -jar /app/app.jar --spring.flyway.command=info 2>/dev/null \
    || log "（business-app 未提供 flyway 子命令，迁移将在 boot 时自动应用）"

# ============ 4. 拉新镜像 ============
awk -v v="${NEW_VERSION}" '/^VERSION=/{print "VERSION=" v; next} {print}' "${ENV_FILE}" > "${ENV_FILE}.tmp" \
    && mv "${ENV_FILE}.tmp" "${ENV_FILE}"
chmod 600 "${ENV_FILE}"

COMPOSE="docker compose -f ${PROJECT_ROOT}/docker-compose.prod.yml --env-file ${ENV_FILE}"

if [[ "${REGISTRY:-local}" != "local" ]]; then
    log "docker compose pull"
    $COMPOSE pull business-app ai-engine frontend
fi

# ============ 5. 滚动重启应用层 ============
log "重启应用层（PG/Redis 不动）"
$COMPOSE up -d --no-deps business-app ai-engine frontend

# ============ 6. healthz ============
wait_http() {
    local name="$1" url="$2" max="${3:-90}" i=0
    while ((i < max)); do
        curl -fsS --max-time 3 "$url" >/dev/null 2>&1 && { log "  ${name} OK"; return 0; }
        sleep 2; i=$((i+1))
    done
    return 1
}

if ! wait_http business-app "http://localhost:18080/api/healthz" 120; then
    log "ERROR: business-app 未就绪。请检查日志或运行: ./deploy/rollback.sh"
    exit 3
fi
wait_http ai-engine "http://localhost:18000/health" 60 || log "WARN: ai-engine 未就绪"
wait_http frontend  "http://localhost:18800/"        30 || log "WARN: frontend 未就绪"

echo "${NEW_VERSION}" > "${PROJECT_ROOT}/deploy/.state/current_version"
log "升级完成 ${CUR_VERSION} -> ${NEW_VERSION} ✓"

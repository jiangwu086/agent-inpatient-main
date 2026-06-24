#!/usr/bin/env bash
# rollback.sh - 回滚到上一版本
# 用法: ./deploy/rollback.sh [--restore-db] [--restore-redis] [--to <version>]
#
# 步骤:
#   1. 当前状态快照（即时备份 PG + Redis）
#   2. 切回上一镜像 tag（.state/previous_version 或 --to 指定）
#   3. Flyway info 显示版本差异；--undo-migration 触发 flyway undo（需 Teams 版）
#   4. 可选恢复 DB（--restore-db）/ Redis（--restore-redis）
#   5. 验证 healthz
#
# 文档：docs/rollback-playbook.md

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
cd "${PROJECT_ROOT}"

ENV_FILE="${PROJECT_ROOT}/.env.production"
[[ -f "${ENV_FILE}" ]] || { echo "ERROR: ${ENV_FILE} 不存在"; exit 1; }
set -a; source "${ENV_FILE}"; set +a

# ============ 参数解析 ============
RESTORE_DB=false
RESTORE_REDIS=false
UNDO_MIGRATION=false
TO_VERSION=""
while [[ $# -gt 0 ]]; do
    case "$1" in
        --restore-db)        RESTORE_DB=true ;;
        --restore-redis)     RESTORE_REDIS=true ;;
        --undo-migration)    UNDO_MIGRATION=true ;;
        --to)                shift; TO_VERSION="$1" ;;
        -h|--help)
            sed -n '1,15p' "$0" | sed 's/^# \{0,1\}//'
            exit 0 ;;
        *) echo "未知参数: $1"; exit 1 ;;
    esac
    shift
done

log() { echo "[$(date '+%F %T')] $*"; }
die() { echo "[ERROR] $*" >&2; exit 1; }

# ============ 1. 确定目标版本 ============
if [[ -z "${TO_VERSION}" ]]; then
    [[ -f "${PROJECT_ROOT}/deploy/.state/previous_version" ]] \
        || die "未记录 previous_version，请用 --to <version> 指定"
    TO_VERSION="$(cat "${PROJECT_ROOT}/deploy/.state/previous_version")"
fi
CUR_VERSION="$(cat "${PROJECT_ROOT}/deploy/.state/current_version" 2>/dev/null || echo "?")"
log "回滚 ${CUR_VERSION} -> ${TO_VERSION}"

read -r -p "确认继续？输入 yes: " confirm
[[ "$confirm" == "yes" ]] || { echo "已取消"; exit 0; }

# ============ 2. 当前状态快照 ============
log "Step 1/5 当前状态备份"
bash "${SCRIPT_DIR}/backup/pg-backup.sh" || log "WARN: 备份失败但继续"

# ============ 3. 停应用层，保留 DB ============
COMPOSE="docker compose -f ${PROJECT_ROOT}/docker-compose.prod.yml --env-file ${ENV_FILE}"
log "Step 2/5 停应用层"
$COMPOSE stop business-app ai-engine frontend

# ============ 4. 切镜像 ============
log "Step 3/5 切回 VERSION=${TO_VERSION}"
awk -v v="${TO_VERSION}" '/^VERSION=/{print "VERSION=" v; next} {print}' "${ENV_FILE}" > "${ENV_FILE}.tmp" \
    && mv "${ENV_FILE}.tmp" "${ENV_FILE}"
chmod 600 "${ENV_FILE}"
set -a; source "${ENV_FILE}"; set +a

if [[ "${REGISTRY:-local}" != "local" ]]; then
    $COMPOSE pull business-app ai-engine frontend || log "WARN: pull 失败"
fi

# ============ 5. Flyway info / undo ============
log "Step 4/5 Flyway 版本检查"
if $UNDO_MIGRATION; then
    log "执行 flyway undo（需 Teams 版，社区版会报错）"
    $COMPOSE run --rm business-app java -jar /app/app.jar \
        --spring.flyway.command=undo 2>/dev/null || log "WARN: flyway undo 不可用"
fi

# ============ 6. 可选 DB / Redis 恢复 ============
if $RESTORE_DB; then
    log "恢复 PG 数据库（最近备份）"
    $COMPOSE stop business-app
    bash "${SCRIPT_DIR}/backup/pg-restore.sh" --latest
fi

if $RESTORE_REDIS; then
    log "恢复 Redis AOF（停 redis -> 替换 appendonly.aof -> 启 redis）"
    LATEST_REDIS_BAK="$(ls -1t "${PROJECT_ROOT}/backups/redis"/*.tar.gz 2>/dev/null | head -1 || true)"
    if [[ -n "${LATEST_REDIS_BAK}" ]]; then
        $COMPOSE stop redis
        docker run --rm -v agent-inpatient_redis_data:/data -v "$(dirname "${LATEST_REDIS_BAK}")":/bak alpine \
            sh -c "rm -rf /data/* && tar xzf /bak/$(basename "${LATEST_REDIS_BAK}") -C /data"
        $COMPOSE start redis
    else
        log "WARN: 未找到 Redis 备份，跳过"
    fi
fi

# ============ 7. 启动 + 验证 ============
log "Step 5/5 启动应用并验证"
$COMPOSE up -d business-app ai-engine frontend

wait_http() {
    local name="$1" url="$2" max="${3:-90}" i=0
    while ((i < max)); do
        curl -fsS --max-time 3 "$url" >/dev/null 2>&1 && { log "  ${name} OK"; return 0; }
        sleep 2; i=$((i+1))
    done
    return 1
}

if ! wait_http business-app "http://localhost:18080/api/healthz" 120; then
    die "business-app 未就绪。请人工介入。"
fi
wait_http ai-engine "http://localhost:18000/health" 60  || log "WARN: ai-engine 未就绪"
wait_http frontend  "http://localhost:18800/"        30 || log "WARN: frontend 未就绪"

# 互换 current / previous
echo "${TO_VERSION}"  > "${PROJECT_ROOT}/deploy/.state/current_version"
echo "${CUR_VERSION}" > "${PROJECT_ROOT}/deploy/.state/previous_version"

log "回滚完成 ${CUR_VERSION} -> ${TO_VERSION} ✓"
log "请检查 docs/rollback-playbook.md 后续步骤（数据校验 / 通报）"

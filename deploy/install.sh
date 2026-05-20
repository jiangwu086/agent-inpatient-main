#!/usr/bin/env bash
# install.sh - 一键部署 agent-inpatient
# 用法: ./deploy/install.sh [version]
#   version 默认 latest，传入会写入 .env 的 VERSION=...
#
# 步骤:
#   1. 检查 docker / docker compose
#   2. 检查 / 生成 .env.production
#   3. docker compose pull（如配置了 REGISTRY）
#   4. docker compose up -d
#   5. 等待 postgres / redis 健康
#   6. 等待 business-app / ai-engine / frontend healthz
#   7. 输出访问地址

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
cd "${PROJECT_ROOT}"

VERSION="${1:-latest}"
ENV_FILE="${PROJECT_ROOT}/.env.production"
EXAMPLE_FILE="${PROJECT_ROOT}/.env.production.example"

log() { echo "[$(date '+%F %T')] $*"; }
die() { echo "[ERROR] $*" >&2; exit 1; }

# ============ 1. 前置检查 ============
log "检查依赖"
command -v docker >/dev/null 2>&1 || die "docker 未安装"
docker compose version >/dev/null 2>&1 || die "docker compose v2 未安装"

# ============ 2. .env ============
if [[ ! -f "${ENV_FILE}" ]]; then
    log ".env.production 不存在，生成密钥"
    [[ -f "${EXAMPLE_FILE}" ]] || die "缺少 ${EXAMPLE_FILE}"
    bash "${SCRIPT_DIR}/generate-secrets.sh"
fi

# 注入 / 更新 VERSION
if grep -q '^VERSION=' "${ENV_FILE}"; then
    awk -v v="${VERSION}" '/^VERSION=/{print "VERSION=" v; next} {print}' "${ENV_FILE}" > "${ENV_FILE}.tmp" \
        && mv "${ENV_FILE}.tmp" "${ENV_FILE}"
else
    echo "VERSION=${VERSION}" >> "${ENV_FILE}"
fi
chmod 600 "${ENV_FILE}"
log "VERSION=${VERSION}"

# 记录当前部署版本（用于 rollback 回退）
mkdir -p "${PROJECT_ROOT}/deploy/.state"
if [[ -f "${PROJECT_ROOT}/deploy/.state/current_version" ]]; then
    cp "${PROJECT_ROOT}/deploy/.state/current_version" "${PROJECT_ROOT}/deploy/.state/previous_version"
fi
echo "${VERSION}" > "${PROJECT_ROOT}/deploy/.state/current_version"

# ============ 3. pull ============
set -a; source "${ENV_FILE}"; set +a
COMPOSE="docker compose --env-file ${ENV_FILE}"

if [[ "${REGISTRY:-local}" != "local" ]]; then
    log "docker compose pull"
    $COMPOSE pull || log "WARN: pull 失败，将走本地 build"
fi

# ============ 4. up ============
log "docker compose up -d"
$COMPOSE up -d

# ============ 5. 等待 PG / Redis 健康 ============
wait_healthy() {
    local svc="$1" max="${2:-60}" i=0
    log "等待 ${svc} 健康"
    while ((i < max)); do
        local st
        st="$(docker inspect -f '{{.State.Health.Status}}' "${svc}" 2>/dev/null || echo none)"
        [[ "$st" == "healthy" ]] && { log "  ${svc} OK"; return 0; }
        sleep 2; i=$((i+1))
    done
    die "${svc} 未在 $((max*2))s 内达到 healthy"
}

wait_healthy inpatient-postgres 60
wait_healthy inpatient-redis 30

# ============ 6. 应用 healthz ============
wait_http() {
    local name="$1" url="$2" max="${3:-90}" i=0
    log "等待 ${name} ${url}"
    while ((i < max)); do
        if curl -fsS --max-time 3 "$url" >/dev/null 2>&1; then
            log "  ${name} OK"; return 0
        fi
        sleep 2; i=$((i+1))
    done
    die "${name} healthz 在 $((max*2))s 内未就绪"
}

wait_http business-app "http://localhost:18080/api/healthz" 120
wait_http ai-engine    "http://localhost:18000/health"     60
wait_http frontend     "http://localhost:18800/"           30

# ============ 7. 输出 ============
log "部署完成 ✓"
cat <<EOF

  访问地址：
    前端:        http://<host>:18800
    业务后端:    http://<host>:18080/api/healthz
    AI 引擎:     http://<host>:18000/health
    PostgreSQL:  <host>:15432
    Redis:       <host>:16379

  下一步：
    1. 安装定时任务：crontab -e（参考 deploy/crontab.example）
    2. 配置 nginx TLS 终端（deploy/nginx/nginx.conf）
    3. 首次跑一次备份：./deploy/backup/pg-backup.sh

EOF

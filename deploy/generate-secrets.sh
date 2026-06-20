#!/usr/bin/env bash
# =====================================================================
# 一键生成 .env.production 中所有密钥
# 用法: bash deploy/generate-secrets.sh [--force]
#   --force  覆盖已存在的 .env.production
# =====================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
ENV_FILE="${ROOT_DIR}/.env.production"
EXAMPLE_FILE="${ROOT_DIR}/.env.production.example"

FORCE=0
if [[ "${1:-}" == "--force" ]]; then
  FORCE=1
fi

if [[ -f "${ENV_FILE}" && "${FORCE}" -eq 0 ]]; then
  echo "[ERROR] ${ENV_FILE} already exists. Use --force to overwrite." >&2
  exit 1
fi

if ! command -v openssl >/dev/null 2>&1; then
  echo "[ERROR] openssl not found in PATH" >&2
  exit 1
fi

if [[ ! -f "${EXAMPLE_FILE}" ]]; then
  echo "[ERROR] ${EXAMPLE_FILE} not found" >&2
  exit 1
fi

echo "[INFO] generating secrets via openssl rand ..."

JWT_SECRET="$(openssl rand -hex 64)"
CRYPTO_MASTER_KEY="$(openssl rand -hex 32)"
CONNECTOR_VAULT_KEY="$(openssl rand -hex 32)"
DB_PASSWORD="$(openssl rand -hex 24)"
REDIS_PASSWORD="$(openssl rand -hex 24)"
MINIO_ROOT_PASSWORD="$(openssl rand -hex 24)"
ALERT_WEBHOOK_SECRET="$(openssl rand -hex 32)"

# 用 awk 行级替换，避免 sed BSD/GNU 差异
TMP="$(mktemp)"
trap 'rm -f "${TMP}"' EXIT

awk -v jwt="${JWT_SECRET}" \
    -v crypto="${CRYPTO_MASTER_KEY}" \
    -v connector_vault="${CONNECTOR_VAULT_KEY}" \
    -v db="${DB_PASSWORD}" \
    -v redis="${REDIS_PASSWORD}" \
    -v minio="${MINIO_ROOT_PASSWORD}" \
    -v alert="${ALERT_WEBHOOK_SECRET}" '
  /^JWT_SECRET=/             { print "JWT_SECRET=" jwt;             next }
  /^CRYPTO_MASTER_KEY=/      { print "CRYPTO_MASTER_KEY=" crypto;   next }
  /^CONNECTOR_VAULT_KEY=/    { print "CONNECTOR_VAULT_KEY=" connector_vault; next }
  /^DB_PASSWORD=/            { print "DB_PASSWORD=" db;             next }
  /^REDIS_PASSWORD=/         { print "REDIS_PASSWORD=" redis;       next }
  /^MINIO_ROOT_PASSWORD=/    { print "MINIO_ROOT_PASSWORD=" minio;  next }
  /^ALERT_WEBHOOK_SECRET=/   { print "ALERT_WEBHOOK_SECRET=" alert; next }
  { print }
' "${EXAMPLE_FILE}" > "${TMP}"

install -m 600 "${TMP}" "${ENV_FILE}"

echo "[OK] wrote ${ENV_FILE} (mode 600)"
echo "[NEXT] review business params (LLM_BASE_URL etc.) in ${ENV_FILE}"

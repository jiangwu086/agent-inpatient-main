#!/usr/bin/env bash
# =====================================================================
# 生成开发/测试用 self-signed TLS 证书
# 用法: bash deploy/nginx/dev-cert.sh [CN]
#   CN 默认 = inpatient.local
#
# 输出:
#   deploy/nginx/certs/fullchain.pem
#   deploy/nginx/certs/privkey.pem
#
# 生产部署请使用 Let's Encrypt：
#   1) DNS 指向本机
#   2) docker run --rm -v $(pwd)/deploy/nginx/certs:/etc/letsencrypt/live/<domain> \
#          -v $(pwd)/deploy/nginx/webroot:/var/www/certbot \
#          certbot/certbot certonly --webroot \
#          -w /var/www/certbot -d <domain> \
#          --agree-tos -m ops@hospital.example --non-interactive
#   3) 把签发出的 fullchain.pem / privkey.pem 拷到 certs/，reload nginx
#   4) 配 cron 每月续期：certbot renew --post-hook "docker exec inpatient-nginx nginx -s reload"
# =====================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CERT_DIR="${SCRIPT_DIR}/certs"
CN="${1:-inpatient.local}"

mkdir -p "${CERT_DIR}"

if ! command -v openssl >/dev/null 2>&1; then
  echo "[ERROR] openssl not found" >&2
  exit 1
fi

if [[ -f "${CERT_DIR}/fullchain.pem" && -f "${CERT_DIR}/privkey.pem" ]]; then
  echo "[WARN] cert already exists at ${CERT_DIR}; remove first to regenerate." >&2
  exit 0
fi

echo "[INFO] generating self-signed cert for CN=${CN} (validity 365d, RSA 4096) ..."

openssl req -x509 -nodes -newkey rsa:4096 \
  -keyout "${CERT_DIR}/privkey.pem" \
  -out    "${CERT_DIR}/fullchain.pem" \
  -days   365 \
  -subj   "/C=CN/ST=Dev/L=Dev/O=Chocwell/OU=Inpatient/CN=${CN}" \
  -addext "subjectAltName=DNS:${CN},DNS:localhost,IP:127.0.0.1"

chmod 600 "${CERT_DIR}/privkey.pem"
chmod 644 "${CERT_DIR}/fullchain.pem"

echo "[OK] wrote:"
echo "    ${CERT_DIR}/fullchain.pem"
echo "    ${CERT_DIR}/privkey.pem"
echo "[REMINDER] self-signed certs are for DEV ONLY. Use Let's Encrypt for prod."

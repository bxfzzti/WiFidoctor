#!/bin/bash
set -euo pipefail

APP_DIR="/opt/speed-api"
DATA_DIR="${APP_DIR}/data"
CADDYFILE="/etc/caddy/Caddyfile"
DOMAIN="${SPEED_API_DOMAIN:-speed-api.dayai.vip}"
RAW_URL="${SPEED_API_SRC_URL:-https://cdn.jsdelivr.net/gh/bxfzzti/WiFidoctor@main/server/speed-api/server.mjs}"

mkdir -p "${DATA_DIR}"

echo "[1/4] Downloading server.mjs..."
curl -fsSL --retry 3 --connect-timeout 10 "${RAW_URL}" -o "${APP_DIR}/server.tmp.mjs"
/usr/local/bin/node --check "${APP_DIR}/server.tmp.mjs"
mv "${APP_DIR}/server.tmp.mjs" "${APP_DIR}/server.mjs"
chmod 755 "${APP_DIR}/server.mjs"

echo "[2/4] Installing systemd service speed-api.service..."
cat > /etc/systemd/system/speed-api.service << 'EOF'
[Unit]
Description=WiFi Speedtest Upload Sink, Meta & Percentile API
After=network.target

[Service]
Type=simple
WorkingDirectory=/opt/speed-api
ExecStart=/usr/local/bin/node /opt/speed-api/server.mjs
Restart=always
RestartSec=2
Environment=SPEED_API_HOST=127.0.0.1
Environment=SPEED_API_PORT=18890
Environment=SPEED_API_DATA_DIR=/opt/speed-api/data

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable speed-api.service
systemctl restart speed-api.service
sleep 1

echo "[3/4] Self-testing local speed-api..."
curl -fsS http://127.0.0.1:18890/api/health && echo ""
head -c 524288 /dev/urandom | curl -fsS -X POST --data-binary @- -H "Content-Type: application/octet-stream" http://127.0.0.1:18890/api/upload && echo ""

echo "[4/4] Configuring Caddy virtual host (${DOMAIN}) without touching existing site..."
if ! grep -q "${DOMAIN}" "${CADDYFILE}"; then
  cp "${CADDYFILE}" "${CADDYFILE}.bak.$(date +%s)"
  cat >> "${CADDYFILE}" << EOF

${DOMAIN} {
  reverse_proxy 127.0.0.1:18890 {
    header_up X-Real-IP {remote_host}
    flush_interval -1
  }
}
EOF
fi

/usr/local/bin/caddy validate --config "${CADDYFILE}" --adapter caddyfile
systemctl reload caddy
echo "SPEED_API_DEPLOY_OK"

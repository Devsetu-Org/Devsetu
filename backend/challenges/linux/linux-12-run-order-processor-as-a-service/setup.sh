#!/usr/bin/env bash
# Installs order-svc (a tiny HTTP health server) with no unit file: today it only
# runs when someone starts it by hand in a terminal.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

box_script <<'EOF'
id orders >/dev/null 2>&1 || useradd --system --user-group --no-create-home \
  --home-dir /opt/order-svc --shell /usr/sbin/nologin orders

install -d -m 755 /opt/order-svc/bin /etc/order-svc

cat > /opt/order-svc/bin/order-svc <<'SH'
#!/bin/bash
# order-svc v1.2 — serves GET /health on $ORDER_SVC_PORT.
set -u
if [ -z "${ORDER_SVC_PORT:-}" ]; then
  echo "order-svc: ORDER_SVC_PORT is not set (see /etc/order-svc/order-svc.env)" >&2
  exit 2
fi
if [ "$(id -u)" -eq 0 ]; then
  echo "order-svc: refusing to run as root; run me as the orders user" >&2
  exit 3
fi
echo "order-svc v1.2 listening on 127.0.0.1:${ORDER_SVC_PORT} as $(id -un)"
trap 'echo "order-svc: shutting down"; exit 0' TERM INT
body='{"status":"ok","service":"order-svc","version":"1.2"}'
while :; do
  printf 'HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: %s\r\nConnection: close\r\n\r\n%s' \
    "${#body}" "$body" | nc -l -N 127.0.0.1 "$ORDER_SVC_PORT" >/dev/null &
  wait $! || sleep 0.2
done
SH
chmod 755 /opt/order-svc/bin/order-svc

cat > /etc/order-svc/order-svc.env <<'ENV'
ORDER_SVC_PORT=8080
ENV
chmod 644 /etc/order-svc/order-svc.env

systemctl disable --now order-svc.service >/dev/null 2>&1 || true
rm -f /etc/systemd/system/order-svc.service
rm -rf /etc/systemd/system/order-svc.service.d
systemctl daemon-reload
pkill -f /opt/order-svc/bin/order-svc || true
EOF
ok "order-svc installed (no unit yet)"

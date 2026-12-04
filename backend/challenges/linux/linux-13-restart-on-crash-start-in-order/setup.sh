#!/usr/bin/env bash
# Vendor units for payment-handler and order-svc. order-svc exits at start
# when payment-handler isn't up, and its unit has no ordering and no restart policy.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"
service_user orders
service_user payment-handler

install_http_service payment-handler v1.1 PAYMENT_HANDLER_PORT
install_http_service order-svc v1.2 ORDER_SVC_PORT
in_box 'mv -f /opt/order-svc/bin/order-svc /opt/order-svc/bin/order-svc-server'
box_write /opt/order-svc/bin/order-svc 755 <<'SH'
#!/bin/bash
# order-svc needs payment-handler at startup to load payment routes.
if ! curl -fsS --max-time 2 http://127.0.0.1:9090/health >/dev/null 2>&1; then
  echo "order-svc: payment-handler unreachable at 127.0.0.1:9090, cannot load payment routes" >&2
  exit 1
fi
exec /opt/order-svc/bin/order-svc-server
SH

write_unit payment-handler.service <<'UNIT'
[Unit]
Description=Payment Handler

[Service]
User=payment-handler
Environment=PAYMENT_HANDLER_PORT=9090
ExecStart=/opt/payment-handler/bin/payment-handler
Restart=on-failure

[Install]
WantedBy=multi-user.target
UNIT

write_unit order-svc.service <<'UNIT'
[Unit]
Description=Order-svc

[Service]
User=orders
Environment=ORDER_SVC_PORT=8080
ExecStart=/opt/order-svc/bin/order-svc

[Install]
WantedBy=multi-user.target
UNIT

box_script <<'EOF'
rm -rf /etc/systemd/system/order-svc.service /etc/systemd/system/order-svc.service.d
systemctl daemon-reload
install -d -m 700 /var/lib/devlabs
sha256sum /lib/systemd/system/order-svc.service > /var/lib/devlabs/order-svc.unit.sha256
systemctl enable payment-handler.service order-svc.service >/dev/null 2>&1
systemctl stop payment-handler.service order-svc.service
systemctl reset-failed order-svc.service 2>/dev/null || true
systemctl start order-svc.service 2>/dev/null || true
EOF
ok "units installed; order-svc failed at start (payment-handler down)"

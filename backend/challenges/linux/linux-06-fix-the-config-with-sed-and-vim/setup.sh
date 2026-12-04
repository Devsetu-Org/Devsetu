#!/usr/bin/env bash
# An order-svc config still pointing at the old queue cluster, with debug logging
# and metrics still commented out. A pristine copy is kept (root-only) to grade
# the backup against.
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/lab.sh"

box_script <<'EOF'
install -d -m 755 /etc/order-svc
install -d -m 700 /var/lib/devlabs
cat > /var/lib/devlabs/app.conf.orig <<'CONF'
[server]
host = 0.0.0.0
port = 8080
log_level = debug
#metrics_port = 9100

[queue]
url = amqp://queue-old.internal:5672
fallback = amqp://queue-old.internal:5673
prefetch = 20

[payments]
endpoint = http://payment.internal:9090
timeout = 5s
CONF
cp /var/lib/devlabs/app.conf.orig /etc/order-svc/app.conf
chmod 644 /etc/order-svc/app.conf
rm -f /etc/order-svc/app.conf.bak
EOF
ok "app.conf seeded"

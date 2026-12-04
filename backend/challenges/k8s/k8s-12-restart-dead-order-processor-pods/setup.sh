#!/usr/bin/env bash
# Seed Order-svc zombie: Running, but GET /health hangs until liveness restart.
set -euo pipefail
: "${LEARNER_NS:?LEARNER_NS required}"
: "${CHALLENGE_ID:?CHALLENGE_ID required}"
kubectl -n "$LEARNER_NS" apply -f - <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: order-svc-deploy
spec:
  replicas: 2
  selector:
    matchLabels:
      app: order-svc
  template:
    metadata:
      labels:
        app: order-svc
    spec:
      volumes:
        - name: zombie-mark
          emptyDir: {}
      containers:
        - name: order-svc
          image: devsetu/zombie-order-svc:1.0
          ports:
            - containerPort: 8000
          resources:
            requests:
              cpu: "20m"
              memory: "32Mi"
            limits:
              cpu: "40m"
              memory: "64Mi"
          volumeMounts:
            - name: zombie-mark
              mountPath: /var/run/zombie
EOF
echo "setup ok: order-svc-deploy 1.0 seeded in ${LEARNER_NS}"

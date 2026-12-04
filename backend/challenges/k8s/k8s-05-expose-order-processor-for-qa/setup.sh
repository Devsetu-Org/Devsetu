#!/usr/bin/env bash
# Seed Order-svc Deployment (v1.1) so NodePort Endpoints can become Ready.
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
      version: v1.1
  template:
    metadata:
      labels:
        app: order-svc
        version: v1.1
    spec:
      containers:
        - name: order-svc
          image: devsetu/order-svc:v1.1
          ports:
            - containerPort: 8000
          resources:
            requests:
              cpu: "20m"
              memory: "32Mi"
            limits:
              cpu: "40m"
              memory: "64Mi"
EOF

echo "setup ok: order-svc-deploy seeded in ${LEARNER_NS}"

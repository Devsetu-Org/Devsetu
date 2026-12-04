# Solution — Keep Broken Pods Out of the Service

Stay in your lab namespace. Update Deployment `order-svc-deploy` with an HTTP **readiness** probe on `/health` so half-booted Pods stay out of Service Endpoints.

Docs: [DevSetu Blog — Probes: Startup, Readiness, and Liveness](/play/devops-engineer/kubernetes/read/probes-liveness-readiness-startup) · [Readiness probe](https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/)

## Solution YAML

Save as `order-svc-readiness-l13.yaml`:

```yaml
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
      containers:
        - name: order-svc
          image: devsetu/order-svc:v1.2
          ports:
            - containerPort: 8000
          resources:
            requests:
              cpu: "20m"
              memory: "32Mi"
            limits:
              cpu: "40m"
              memory: "64Mi"
          readinessProbe:
            httpGet:
              path: /health
              port: 8000
            initialDelaySeconds: 5
            periodSeconds: 5
            failureThreshold: 3
```

## Declarative

```bash
kubectl apply -f order-svc-readiness-l13.yaml
kubectl get deploy order-svc-deploy
kubectl get pods -l app=order-svc
kubectl get endpoints order-svc-svc
```

Wait until **2** Pods are Ready and `order-svc-svc` has Endpoints, then **Submit**.

Do not remove the Service. Work only in your lab namespace (not `default`).

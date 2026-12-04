# Solution — Cap Order-svc CPU and Memory

Stay in your lab namespace. Update Deployment `order-svc-deploy` to keep existing requests and add limits **250m** CPU / **256Mi** memory.

Docs: [DevSetu Blog — Requests, Limits, and Quotas](/play/devops-engineer/kubernetes/read/requests-limits-quotas) · [Resource limits](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/)

## Solution YAML

Save as `order-svc-resources-l11.yaml`:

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
              cpu: "100m"
              memory: "128Mi"
            limits:
              cpu: "250m"
              memory: "256Mi"
```

## Declarative

```bash
kubectl apply -f order-svc-resources-l11.yaml
kubectl get deploy order-svc-deploy
kubectl get pods -l app=order-svc
kubectl get pod -l app=order-svc -o jsonpath='{range .items[0].spec.containers[0].resources}{.limits}{end}'
```

Wait until **2** Pods are Ready, then **Submit**.

Do not remove requests. Work only in your lab namespace (not `default`).

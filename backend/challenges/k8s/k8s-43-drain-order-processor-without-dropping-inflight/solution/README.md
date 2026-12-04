# Solution — Drain Order-svc Without Dropping Inflight Work

Stay in your lab namespace. Give Order-svc a graceful shutdown (`terminationGracePeriodSeconds` + `preStop`) and a PDB so drains keep enough replicas.

Docs: [Container lifecycle hooks](https://kubernetes.io/docs/concepts/containers/container-lifecycle-hooks/) · [Pod Disruption Budgets](https://kubernetes.io/docs/tasks/run-application/configure-pdb/)

## Solution YAML

Save as `order-svc-graceful-l43.yaml`:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: order-svc-deploy
spec:
  replicas: 4
  selector:
    matchLabels:
      app: order-svc
  template:
    metadata:
      labels:
        app: order-svc
    spec:
      terminationGracePeriodSeconds: 30
      containers:
        - name: order-svc
          image: devsetu/order-svc:v1.0
          ports:
            - containerPort: 8000
          lifecycle:
            preStop:
              exec:
                command: ["/bin/sh", "-c", "sleep 5"]
          resources:
            requests:
              cpu: "20m"
              memory: "32Mi"
            limits:
              cpu: "40m"
              memory: "64Mi"
---
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: order-svc-pdb
spec:
  minAvailable: 3
  selector:
    matchLabels:
      app: order-svc
```

## Declarative

```bash
kubectl apply -f order-svc-graceful-l43.yaml
kubectl rollout status deploy/order-svc-deploy
kubectl get pdb order-svc-pdb
```

Wait until Deployment is **4/4** Ready and the PDB exists with `minAvailable: 3`, then **Submit**. Do not set grace period to `0`.

# Solution — Roll Forward and Undo Order-svc

Stay in your lab namespace. Set RollingUpdate surge settings, roll Order-svc to `v1.2`, then **undo** to the previous revision (`v1.1`).

Docs: [Deployments — rolling update](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/#rolling-update-deployment) · [rollout undo](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/kubectl_rollout_undo/)

## Solution YAML

Save as `order-svc-rollout-l40.yaml` (forward change before undo):

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: order-svc-deploy
spec:
  replicas: 3
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0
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
```

## Declarative

```bash
kubectl apply -f order-svc-rollout-l40.yaml
kubectl rollout status deploy/order-svc-deploy
kubectl set image deploy/order-svc-deploy order-svc=devsetu/order-svc:v1.2  # if already applied via YAML
kubectl rollout undo deploy/order-svc-deploy
kubectl rollout status deploy/order-svc-deploy
kubectl get deploy order-svc-deploy -o jsonpath='{.spec.template.spec.containers[0].image}{"\n"}'
```

Final image must be `devsetu/order-svc:v1.1` with **3/3** Ready. Do not delete the Deployment to “fix” the version.

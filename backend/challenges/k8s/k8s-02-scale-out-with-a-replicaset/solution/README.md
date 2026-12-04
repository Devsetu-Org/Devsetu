# Solution — Scale Out with a ReplicaSet

Stay in your lab namespace. Create ReplicaSet `order-svc-rs` with **3** replicas so Order-svc runs as a managed group of identical Pods (not a Deployment yet).

Docs: [DevSetu Blog — ReplicaSets and Deployments](/play/devops-engineer/kubernetes/read/controllers-replicasets-deployments) · [ReplicaSet](https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/)

## Solution YAML

Save as `order-svc-rs-l2.yaml` (Scratch pad or a file in your lab home):

```yaml
apiVersion: apps/v1
kind: ReplicaSet
metadata:
  name: order-svc-rs
spec:
  replicas: 3
  selector:
    matchLabels:
      app: order-svc
      version: v1.0
  template:
    metadata:
      labels:
        app: order-svc
        version: v1.0
    spec:
      containers:
        - name: order-svc
          image: devsetu/order-svc:v1.0
          ports:
            - containerPort: 8000
```

Selector labels must match the Pod template labels (`app=order-svc`, `version=v1.0`).

## Declarative

Apply the manifest, then check replicas:

```bash
kubectl apply -f order-svc-rs-l2.yaml
kubectl get rs order-svc-rs
kubectl get pods -l app=order-svc,version=v1.0 -o wide
```

Wait until **3** Pods are `Running` and `READY` is `1/1` each, then **Submit**.

Do not create a Deployment — that is the next challenge.

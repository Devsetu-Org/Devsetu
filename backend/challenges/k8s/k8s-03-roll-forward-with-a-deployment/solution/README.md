# Solution — Roll Forward with a Deployment

Stay in your lab namespace. Create Deployment `order-svc-deploy` with **3** replicas on image **v1.1** so Order-svc can roll forward without deleting a bare ReplicaSet by hand.

Docs: [DevSetu Blog — ReplicaSets and Deployments](/play/devops-engineer/kubernetes/read/controllers-replicasets-deployments) · [Deployments](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)

## Solution YAML

Save as `order-svc-deployment-l3.yaml` (Scratch pad or a file in your lab home):

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: order-svc-deploy
spec:
  replicas: 3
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
```

Selector labels must match the Pod template labels (`app=order-svc`, `version=v1.1`).

## Declarative

Apply the manifest, then check the rollout:

```bash
kubectl apply -f order-svc-deployment-l3.yaml
kubectl get deploy order-svc-deploy
kubectl get pods -l app=order-svc,version=v1.1 -o wide
```

Wait until **3** Pods are `Running` and `READY` is `1/1` each, then **Submit**.

Do not create a bare ReplicaSet — grade looks for a Deployment.

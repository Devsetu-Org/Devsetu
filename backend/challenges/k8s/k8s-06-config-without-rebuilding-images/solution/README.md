# Solution — Config Without Rebuilding Images

Stay in your lab namespace. Create ConfigMap `order-svc-config` with production settings, then Deploy Order-svc on **v1.2** with those keys injected as environment variables.

Docs: [DevSetu Blog — ConfigMaps and Secrets](/play/devops-engineer/kubernetes/read/configmaps-secrets) · [ConfigMaps](https://kubernetes.io/docs/concepts/configuration/configmap/)

## Solution YAML

Save as `order-svc-config-l6.yaml`:

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: order-svc-config
data:
  MIN_ORDER_VALUE: "50"
  MAX_ITEMS_PER_ORDER: "20"
  LOG_LEVEL: "INFO"
```

Save as `order-svc-deployment-l6.yaml`:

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
      version: v1.2
  template:
    metadata:
      labels:
        app: order-svc
        version: v1.2
    spec:
      containers:
        - name: order-svc
          image: devsetu/order-svc:v1.2
          ports:
            - containerPort: 8000
          envFrom:
            - configMapRef:
                name: order-svc-config
```

You may also inject each key with `env[].valueFrom.configMapKeyRef` instead of `envFrom` — grade accepts either style.

## Declarative

```bash
kubectl apply -f order-svc-config-l6.yaml
kubectl apply -f order-svc-deployment-l6.yaml
kubectl get cm order-svc-config
kubectl get deploy order-svc-deploy
kubectl get pods -l app=order-svc,version=v1.2
```

Wait until **3** Pods are `Running` and `READY` is `1/1` each, then **Submit**.

Work only in your lab namespace (not `default`).

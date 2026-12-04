# Solution — Keep Credentials in a Secret

Stay in your lab namespace. Put non-secret settings in a ConfigMap and the payment gateway API key in a Secret, then Deploy Order-svc **v1.2** wired to both.

Docs: [DevSetu Blog — ConfigMaps and Secrets](/play/devops-engineer/kubernetes/read/configmaps-secrets) · [Secrets](https://kubernetes.io/docs/concepts/configuration/secret/)

## Solution YAML

Save as `order-svc-config-l7.yaml`:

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

Save as `order-svc-secret-l7.yaml`:

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: order-svc-secrets
type: Opaque
data:
  PAYMENT_API_KEY: cWItbGl2ZS1nYXRld2F5LWtleS0yMDI2
```

Save as `order-svc-deployment-l7.yaml`:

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
          env:
            - name: PAYMENT_API_KEY
              valueFrom:
                secretKeyRef:
                  name: order-svc-secrets
                  key: PAYMENT_API_KEY
```

Do **not** put `PAYMENT_API_KEY` in the ConfigMap.

## Declarative

```bash
kubectl apply -f order-svc-config-l7.yaml
kubectl apply -f order-svc-secret-l7.yaml
kubectl apply -f order-svc-deployment-l7.yaml
kubectl get cm order-svc-config
kubectl get secret order-svc-secrets
kubectl get deploy order-svc-deploy
kubectl get pods -l app=order-svc,version=v1.2
```

Wait until **3** Pods are `Running` and `READY` is `1/1` each, then **Submit**.

Work only in your lab namespace (not `default`).

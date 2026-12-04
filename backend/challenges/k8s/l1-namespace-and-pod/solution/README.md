# Solution — Migrate Order-svc

Stay in your lab namespace (kubectl already defaults there). Create Pod `order-svc-pod` with container `order-svc`, image `devsetu/order-svc:v1.0`, and **containerPort 8000**.

Docs: [DevSetu Blog — Containers, Runtimes, and Pods](/play/devops-engineer/kubernetes/read/containers-runtimes-pods) · [Pods](https://kubernetes.io/docs/concepts/workloads/pods/)

## Solution YAML

Save as `order-svc-pod-l1.yaml` (Scratch pad or a file in your lab home):

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: order-svc-pod
spec:
  containers:
    - name: order-svc
      image: devsetu/order-svc:v1.0
      ports:
        - containerPort: 8000
```

## Declarative

Apply the manifest, then watch the Pod:

```bash
kubectl apply -f order-svc-pod-l1.yaml
kubectl get pod order-svc-pod -w
```

Wait until `STATUS` is `Running` and `READY` is `1/1`, then **Submit**.

# zuban-lsp

On-demand Python language server image for Software Engineer code-labs.

- Binary: [Zuban](https://zubanls.com) (`zuban server`) — **AGPL-3.0** (see `NOTICE`)
- Also includes `psycopg2-binary` + `types-psycopg2` (Databases) and `fastapi` + `uvicorn` (HTTP & APIs)
- RAM target: ≤150 MiB when running under kube limits

## Build & push (ECR, arm64 + amd64)

```bash
# from repo root
aws ecr get-login-password --region ap-south-2 \
  | docker login --username AWS --password-stdin 204098850303.dkr.ecr.ap-south-2.amazonaws.com

docker buildx build \
  --platform linux/amd64,linux/arm64 \
  -t 204098850303.dkr.ecr.ap-south-2.amazonaws.com/devlabs/zuban-lsp:v0.2 \
  --push \
  images/zuban-lsp
```

Local smoke (arm64):

```bash
docker build -t devsetu/zuban-lsp:v0.2 images/zuban-lsp
docker run --rm --memory=150m --cpus=0.2 devsetu/zuban-lsp:v0.2 zuban --version
```

Backend env: `CODE_LAB_LSP_IMAGE=204098850303.dkr.ecr.ap-south-2.amazonaws.com/devlabs/zuban-lsp:v0.2`

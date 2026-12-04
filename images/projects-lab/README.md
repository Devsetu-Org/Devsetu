# `devsetu/projects-lab`

Shell image for **Projects** (minors / majors): Go 1.22, Python 3, g++/make/gdb.

- No systemd, no docker — `sleep infinity` as PID 1, user `learner` (uid 1000).
- Toolchains are **baked in**. Chapters are stdlib-first; do not `apt install` compilers at runtime.
- Also ships **FastAPI + uvicorn** (HTTP & APIs code-labs) and **Postgres + psycopg2** (Databases).
- Runs on `devlabs.io/pool=linux` (same as Linux / Git — `labs-linux-elastic`).

Default tag (ECR): `204098850303.dkr.ecr.ap-south-2.amazonaws.com/devlabs/projects-lab:v0.3`

## Build & push (ECR, arm64 + amd64)

```bash
# from repo root
aws ecr get-login-password --region ap-south-2 \
  | docker login --username AWS --password-stdin 204098850303.dkr.ecr.ap-south-2.amazonaws.com

docker buildx build \
  --platform linux/amd64,linux/arm64 \
  -t 204098850303.dkr.ecr.ap-south-2.amazonaws.com/devlabs/projects-lab:v0.3 \
  --push \
  images/projects-lab
```

Local smoke (arm64):

```bash
docker build -t devsetu/projects-lab:v0.3 images/projects-lab
./images/projects-lab/smoke-local.sh
```

Backend env: `PROJECTS_LAB_IMAGE=204098850303.dkr.ecr.ap-south-2.amazonaws.com/devlabs/projects-lab:v0.3`

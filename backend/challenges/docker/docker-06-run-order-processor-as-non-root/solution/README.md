# Solution — Run Dispatch as Non-Root

Unless the image says otherwise, the process in a container runs as **root** (UID 0).

## 1. See the problem

```bash
cd ~/dispatch
docker build -t quickbyte/dispatch:1.5 .
docker run --rm quickbyte/dispatch:1.5 id
```

## 2. The Dockerfile

Create the user **before** `USER`, after installing packages (install still needs root):

```dockerfile
RUN useradd --system --uid 10001 --no-create-home --shell /usr/sbin/nologin dispatch

USER 10001
```

Leave `/app` owned by root so a compromised app cannot rewrite itself.

## 3. Build and run

```bash
docker build -t quickbyte/dispatch:1.5 ~/dispatch
docker run --rm quickbyte/dispatch:1.5 id
docker rm -f dispatch
docker run -d --name dispatch -p 8084:8000 quickbyte/dispatch:1.5
curl http://127.0.0.1:8084/health
```

Then **Submit**.

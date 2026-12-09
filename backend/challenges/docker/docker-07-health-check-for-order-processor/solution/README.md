# Solution — Health Check for Dispatch

A **HEALTHCHECK** tells Docker how to ask the app itself; `docker ps` then shows `(healthy)` or `(unhealthy)`.

## 1. Add the health check and labels

```dockerfile
LABEL org.opencontainers.image.title="dispatch" \
      org.opencontainers.image.version="1.6" \
      com.quickbyte.team="delivery"

ENV APP_VERSION=v1.6

HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
  CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=2)"]
```

The probe runs **inside** the container. Exit 0 = healthy.

## 2. Build, run, watch

```bash
docker build -t quickbyte/dispatch:1.6 ~/dispatch
docker rm -f dispatch
docker run -d --name dispatch -p 8082:8000 quickbyte/dispatch:1.6
docker ps
```

Wait until STATUS shows `(healthy)`, then **Submit**.

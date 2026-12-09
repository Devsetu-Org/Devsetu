# Solution — Write a Dockerfile for Dispatch

A **Dockerfile** is the repeatable recipe for an image. `docker build` runs it top to bottom, freezing each instruction into a **layer**.

## 1. Inspect the release folder

```bash
cd ~/dispatch
ls
cat requirements.txt
```

## 2. Write `~/dispatch/Dockerfile`

```dockerfile
FROM python:3.12-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app.py .

ENV APP_VERSION=v1.3
EXPOSE 8000

CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8000"]
```

`EXPOSE` documents the port; `-p` publishes it. Exec-form `CMD` runs uvicorn as PID 1 so `docker stop`'s SIGTERM reaches it directly.

## 3. Build, run, and verify

```bash
docker build -t quickbyte/dispatch:1.3 ~/dispatch
docker rm -f dispatch
docker run -d --name dispatch -p 8081:8000 quickbyte/dispatch:1.3
curl http://127.0.0.1:8081/health
```

If you rebuild after starting **dispatch**, remove and run the container again so it uses the latest image.

Then **Submit**.

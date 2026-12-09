# Solution — Fast Rebuilds for Dispatch

Two problems with one cause: `COPY . .` copies **everything** in the folder, before anything else.

## 1. See the problem

```bash
cd ~/dispatch
ls -A
docker build -t quickbyte/dispatch:1.4 .
docker run --rm --entrypoint ls quickbyte/dispatch:1.4 -A /app
```

## 2. Rewrite the Dockerfile

Copy and install `requirements.txt` first, then copy only `app.py` so secrets/junk stay out and code edits reuse the pip layer.

```dockerfile
FROM python:3.12-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app.py .

ENV APP_VERSION=v1.4
EXPOSE 8000

CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8000"]
```

```bash
docker build -t quickbyte/dispatch:1.4 ~/dispatch
docker run --rm --entrypoint ls quickbyte/dispatch:1.4 -A /app
echo '# tweak' >> ~/dispatch/app.py
docker build --progress=plain -t quickbyte/dispatch:1.4 ~/dispatch 2>&1 | grep -A1 'pip install'
```

Then **Submit**.

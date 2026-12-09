# Solution — Run Dispatch

With Docker, the image already contains the app; you choose **which version** and **which port** when you start it.

Record discovered values in the **Investigation** tab. Do not write them to a file.

## 1. Clear the name and run v1.0

```bash
docker ps -a
# dispatch   quickbyte/dispatch:v0.1   Created
docker rm dispatch

docker images | grep dispatch
docker run -d --name dispatch -p 8080:8000 quickbyte/dispatch:v1.0
docker ps
```

`-p 8080:8000` publishes **host** 8080 to **container** 8000.

## 2. Check health and create a job

```bash
curl http://127.0.0.1:8080/health
# {"status":"ok","version":"v1.0"}

curl -s -X POST http://127.0.0.1:8080/orders \
  -H 'Content-Type: application/json' \
  -d '{"customer_id":"c-42","items":["masala-dosa"],"total":60}'
```

Paste the **version** (`v1.0`) and the **order_id** into Investigation.

Then **Submit**.

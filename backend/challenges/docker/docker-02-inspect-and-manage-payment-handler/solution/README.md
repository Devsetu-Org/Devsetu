# Solution — Inspect the Kitchen Service Container

## 1. Capture the Kitchen snapshot

```bash
docker inspect -f '{{json .Config.Env}}' kitchen
docker exec kitchen cat /tmp/shift-report-input.txt
```

Record the value of `REPORT_FORMAT` and the exact staging-file line in **Investigation**. That file stays inside the container — it is what shift-close would have read.

## 2. Record the failed job's exit code

```bash
docker ps -a --filter name=shift-close
docker inspect -f '{{.State.ExitCode}}' shift-close
```

Record the exit code in **Investigation** before removing the container. Do **not** start a new `shift-close` — tonight is evidence and cleanup only.

## 3. Leave the host ready for the next shift

```bash
docker restart kitchen
docker inspect -f '{{.State.Status}}' kitchen
docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' kitchen
```

Verify the status is `running`, then record the current container IP in **Investigation**. Restart clears leftover report state on **kitchen**; it does not rebuild last night's missing summary.

```bash
docker rm shift-close
```

Leave `kitchen` running and **Submit**.

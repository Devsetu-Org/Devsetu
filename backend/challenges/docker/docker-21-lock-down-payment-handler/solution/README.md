# Solution — Lock Down Kitchen

kitchen handles card data, so it's the container an attacker wants most. If they find a bug in the app, what they can do next depends on how the container runs. **Least privilege**: take away everything the app doesn't need, so a compromise stays small.

Docs: [Runtime privilege and Linux capabilities](https://docs.docker.com/engine/containers/run/#runtime-privilege-and-linux-capabilities) · [Docker security](https://docs.docker.com/engine/security/)

## See what it runs with

```bash
docker inspect -f 'user={{.Config.User}} caps={{.HostConfig.CapAdd}} ro={{.HostConfig.ReadonlyRootfs}}' kitchen
docker exec kitchen id                       # uid=0(root)
docker exec kitchen sh -c 'grep Cap /proc/1/status'
docker port kitchen                          # 0.0.0.0:8001
```

## Recreate it locked down

```bash
docker rm -f kitchen
docker run -d --name kitchen \
  --read-only --tmpfs /tmp \
  --cap-drop ALL \
  --security-opt no-new-privileges \
  -p 127.0.0.1:8001:8000 \
  devsetu/kitchen:v1.1
```

| Flag | What it takes away |
|---|---|
| (no `--user 0`) | Root. The image already says `USER 1000`. |
| `--cap-drop ALL` | Every Linux **capability**: the pieces root's power is split into (`NET_ADMIN` reconfigures networking, `SYS_PTRACE` reads other processes' memory, `CHOWN`, `NET_RAW`...). A web app on port 8000 needs none. |
| `--security-opt no-new-privileges` | setuid binaries (`su`, `sudo`, `passwd`) can't gain privileges, even if they're in the image. |
| `--read-only` | Nobody can drop tools or modify the app on disk. |
| `--tmpfs /tmp` | A small writable scratch dir for the process, in memory. |
| `-p 127.0.0.1:...` | Only the box itself can reach it. |

Try `--read-only` without `--tmpfs /tmp` and read `docker logs`: the process fails because it can't create temp files. That's the normal workflow: lock everything, then open exactly what the logs say is needed.

## Check

```bash
docker exec kitchen id                       # uid=1000(appuser)
docker exec kitchen sh -c 'grep CapEff /proc/1/status'   # 0000000000000000
docker exec kitchen touch /app/x             # Read-only file system
curl http://127.0.0.1:8001/health
```

These map one-to-one onto a Kubernetes `securityContext`: `runAsNonRoot`, `capabilities.drop: [ALL]`, `allowPrivilegeEscalation: false`, `readOnlyRootFilesystem: true`.

Then **Submit**.

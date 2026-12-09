# Solution — First Containers on the Dispatch Host

A **container** is a process that Docker starts from an **image**. `docker run` creates a container and starts it; when the main process exits, the container stops but stays around until you remove it.

Record discovered values in the **Investigation** tab. Do not write them to a file.

## 1. Orient on the CLI (version + listing)

```bash
docker version
docker version -f '{{.Server.Version}}'

docker images
docker images -q alpine:3.20
# or: docker image ls alpine:3.20
```

Paste into Investigation:

- **Server** version → Docker Engine (Server) version
- Image ID for `alpine:3.20` → Alpine image ID (short ID is fine)

## 2. The intern's leftover (`dummy-1`)

```bash
docker ps -a
docker logs dummy-1
docker logs dummy-1 | awk '/processed batch/ {id=$NF} END {print id}'
docker rm dummy-1
```

Several lines say `processed batch …`. Paste the **last** batch id into Investigation.

## 3. Run scratchpad and list it

```bash
docker run -d --name scratchpad alpine:3.20 sleep infinity
docker ps
docker ps -q --filter name=^scratchpad$
# or: docker inspect -f '{{.Id}}' scratchpad
```

Paste scratchpad's container ID into Investigation (short or full).

Then **Submit**.

# DevOps Engineer → Docker blogs curriculum

**Track:** DevOps Engineer → Docker (`/track/devops-engineer/docker`)  
**Source of copy:** `frontend/src/constants/dockerReadings.ts`  
**Figures:** `frontend/src/components/DockerReadingAnims.tsx` (animation names prefixed `docker-`)  
**Routes:** `/track/devops-engineer/docker/read/:slug`  
**Voice / rules:** `.cursor/rules/docker-blogs.mdc` (+ `docker-blogs-generic-scenarios.mdc`)

**Purpose:** Blogs are concept pieces. Each one explains an idea in depth (how it works underneath, why it exists, what goes wrong) so the labs that follow feel obvious. They never walk a specific lab, bug or graded task, and use generic examples (`my-api`, `notes-db`, `registry.example.com`), never lab names.

**Density rule:** One blog per topic, not one per lab. Each blog clubs 2–4 **adjacent** labs and sits on the track right before the first of them. `gatedByChallengeId` = first lab the blog covers.

**Flow:** Free-flowing narrative, problem → idea → Docker term. Each section's last paragraph sets up the next question.

**Figure budget:** **2 animations** per blog (B0 opener: up to 4); **at most 1 static image** (B2, B7, B9 plan one).

**Status:** **B0–B10 rewritten** in the narrative style (concept blogs, generic examples, enriched animations). Shelf interleave matches the overview table.

---

## Readings overview

| # | Slug | One job | Labs it covers |
|---|------|---------|----------------|
| **B0** | `what-a-container-really-is` | Why containers exist; a container is a fenced process (namespaces + cgroups); image vs container; not a VM; what `docker run` does | 00 |
| **B1** | `run-inspect-and-manage-containers` | Lifecycle, `run` flags, `ps` / `logs` / `exec` / `inspect`, stop vs kill, cleanup | 01 · 02 |
| **B2** | `dockerfiles-layers-and-cache` | Instructions, build context, `.dockerignore`, layers, cache order, multi-stage, image size | 03 · 04 · *(05, not in catalog)* |
| **B3** | `images-that-behave-in-production` | PID 1 and signals, exec form, non-root `USER`, file ownership, `HEALTHCHECK` | 06 · 07 |
| **B4** | `config-and-secrets` | `ENV` vs `-e` vs `--env-file` precedence; secrets leak via layers/`history`; build secrets; runtime secret files | 08 · 09 |
| **B5** | `where-container-data-lives` | Writable layer vs named volume vs bind mount vs tmpfs; permissions; backing up a volume | 10 · 11 |
| **B6** | `container-networking` | Default vs user-defined bridge, name-based DNS, publish vs `EXPOSE`, `127.0.0.1` binding, internal networks | 12 · 13 |
| **B7** | `compose-the-stack` | Services / networks / volumes in one file; `depends_on` + healthy condition; overrides, profiles, interpolation | 14 · 15 · 16 |
| **B8** | `registries-tags-and-rollbacks` | Push/pull, private registry auth, tag vs digest, pinning, rolling back to a known-good image | 17 · 18 |
| **B9** | `running-safely-on-a-shared-host` | Restart policies, memory/CPU limits (OOM, exit 137), cap-drop, read-only rootfs, `no-new-privileges` | 19 · 20 · 21 |
| **B10** | `day-2-troubleshooting` | Log drivers + rotation, `system df` / `prune`, exit codes, crashloop triage, incident playbook | 22 · 23 · 24 · 25 |

---

## Interleave (shelf order)

```text
[B0] → 00
[B1] → 01 · 02
[B2] → 03 · 04
[B3] → 06 · 07
[B4] → 08 · 09
[B5] → 10 · 11
[B6] → 12 · 13
[B7] → 14 · 15 · 16
[B8] → 17 · 18
[B9] → 19 · 20 · 21
[B10] → 22 · 23 · 24 · 25 (capstone)
```

`DOCKER_READINGS_BEFORE_LABS = [B0]`; every other blog goes in `DOCKER_READINGS_AFTER_CHALLENGE` keyed by the lab **before** its first covered lab (B1 after 00, B2 after 02, B3 after 04, B4 after 07, B5 after 09, B6 after 11, B7 after 13, B8 after 16, B9 after 18, B10 after 21).

---

## Section sketches + figures

Every animation needs a visible teaching asymmetry (bad vs good, before vs after). Caption restates it in one sentence.

### B0 — What a container really is
One story, start to finish: an app is more than its code (the whole stack drifts when built by hand) · a container is an ordinary Linux process with a private view (files, network, processes, limits → namespaces + cgroups; lives as long as its main process) · image vs container (read-only layers + writable layer; names and tags as a subsection) · not a VM · what `docker run` does (client → socket → engine → registry → fenced process; socket = root) · Docker and the wider container world (OCI, containerd, Podman, CRI-O).
- **Anim `docker-drift-vs-image`** — three machines each assemble the same four-layer stack by hand and a different layer turns red on each vs the stack packed once into `my-api:v1.4` and dropped onto all three.
- **Anim `docker-container-process`** — host `ps` list with `my-api` fenced among `sshd` and `cron`; side panel reveals what it sees, one namespace or cgroup at a time.
- **Anim `docker-vm-vs-container`** — guest-OS stack vs shared-kernel stack, with a boot race: VM bar crawls to ~30 s, containers are up in ~0.3 s.
- **Anim `docker-run-under-the-hood`** — `docker run -d --name web my-api:v4.2.0`; a packet travels client → engine → registry (pull missing layers) → back → host kernel, ending in `PID 1 · running` and the printed container ID.

### B1 — Run, inspect, and manage containers
One story after B0’s map: four states (created → running → exited → removed) · start-well flags (`-d`, `--name`, command override, `--rm`) · see what is there (`ps` / `ps -a`, logs, inspect) · run vs exec · stop vs kill (SIGTERM grace, then SIGKILL) · cleanup without surprises.
- **Anim `docker-lifecycle`** — four states light up in order; a logs chip appears at *exited* and crosses out at *removed*.
- **Anim `docker-run-vs-exec`** — `run` drops a new container (own writable layer, PID 1) from `my-api:v1` vs `exec` adds a `+ shell` inside an existing live container.

### B2 — Dockerfiles, layers, and the build cache
Why a recipe beats `docker commit` · core instructions + build context / `.dockerignore` · each instruction freezes a layer · cache order (deps before code; clean up in the same `RUN`) · multi-stage (build fat, ship slim) · build → run → replace.
- **Anim `docker-layer-stack`** — Dockerfile lines light up and stack into read-only image layers; a dashed writable layer appears on top for the container.
- **Anim `docker-cache-bust`** — code-first: every step rebuilds (red) vs deps-first: first three cached (green), only `COPY app` rebuilds (amber).
- **Still `docker-multistage`** (`animate: false`) — fat builder stage → `COPY --from` → slim runtime with only the binary.

### B3 — Images that behave in production
Why “it runs” isn’t enough · PID 1 must hear SIGTERM (exec vs shell form; ENTRYPOINT + CMD) · run as non-root (`USER`, `COPY --chown`, ports > 1024) · alive ≠ healthy (`HEALTHCHECK` timing flags; probe with tools already in the image).
- **Anim `docker-pid1-signals`** — shell form: `sh` is PID 1, timer crawls to SIGKILL vs exec form: app is PID 1 and drains to exit 0.
- **Anim `docker-health-states`** — plain “Up” while the app is hung vs probe ticks starting → healthy → unhealthy.

### B4 — Config and secrets
Same image, different environments · `ENV` defaults · `-e` and `--env-file` · precedence · what not to put in env vars · why `COPY` + `rm` still leaks a secret (layers, `docker history`) · build-time secrets (`RUN --mount=type=secret`) · runtime secrets as mounted files · checking an image for leaks.
- **Anim `docker-config-precedence`** — image default → env file → `-e` override; the value the container actually sees.
- **Anim `docker-secret-in-layers`** — secret deleted in a later layer still readable in an earlier one vs build secret mount never lands in any layer.

### B5 — Where container data lives
Writable layer dies with the container · named volumes · bind mounts · tmpfs · choosing between them · permissions and UID mismatches · read-only mounts · backing up and restoring a volume.
- **Anim `docker-writable-layer-loss`** — data in writable layer gone after `rm` vs named volume reattaches to the replacement container.
- **Anim `docker-mount-types`** — three lanes: volume (Docker-managed), bind mount (live host folder, edits both ways), tmpfs (RAM, gone on stop).

### B6 — Container networking
What a container sees on the network · default bridge (IP only) · user-defined bridge + built-in DNS · connecting/disconnecting · `EXPOSE` vs `-p` · binding to `127.0.0.1` vs `0.0.0.0` · keeping databases unpublished · internal networks · debugging connectivity from inside.
- **Anim `docker-default-vs-user-bridge`** — default bridge: names don't resolve vs user-defined network: `db` resolves by name; a container on neither is unreachable.
- **Anim `docker-port-publish`** — outside traffic hits `0.0.0.0:8080` (reachable), `127.0.0.1:8080` (host only), and an unpublished DB (blocked).

### B7 — Compose the stack
Why Compose (vs a script of `docker run`) · anatomy of `compose.yaml` · default project network and named volumes · `up` / `down` / `logs` / `ps` · start order: `depends_on` vs `condition: service_healthy` · env interpolation and `.env` · override files and profiles for dev vs prod · `down -v` warning.
- **Anim `docker-compose-up`** — many `docker run` lines collapse into one file; `up` creates network, volume, services together.
- **Anim `docker-depends-healthy`** — plain `depends_on`: app starts while DB boots and errors vs `service_healthy`: app waits.
- **Static image** — base `compose.yaml` + prod override merge into the effective config.

### B8 — Registries, tags, and rollbacks
What a registry is · image name anatomy (host/namespace/repo:tag) · `tag`, `push`, `pull` · private registry login · tags move, digests don't · pinning by digest · keeping old versions around · rollback = run the previous known-good image · release habits (immutable version tags, never deploy `latest`).
- **Anim `docker-tag-vs-digest`** — re-push moves tag `v2` to new bytes; digest stays pinned to the original.
- **Anim `docker-rollback`** — bad v3 running → repoint to v2 digest → containers replaced, traffic recovers.

### B9 — Running safely on a shared host
Restart policies (`no`, `on-failure[:N]`, `unless-stopped`, `always`) and matching them to the job · memory limits and OOM kill (exit 137) · CPU limits and throttling · `docker stats` · least privilege: non-root, `--cap-drop ALL` + add back, `--read-only` + tmpfs, `no-new-privileges` · what `--privileged` gives away.
- **Anim `docker-restart-policies`** — crash timeline per policy, including after manual stop and daemon restart.
- **Anim `docker-memory-limit-oom`** — no limit: one container starves neighbours vs limit: it's OOM-killed with exit 137, others unaffected.
- **Static image** — hardening rings: non-root → dropped caps → read-only rootfs → no-new-privileges.

### B10 — Day-2 troubleshooting
Where logs go (`json-file`, `local`) and rotation (`max-size`, `max-file`, daemon default) · what fills `/var/lib/docker` · `docker system df` · safe pruning (images, build cache, volumes caution) · reading exit codes (0, 1, 125–127, 137, 143) · crashloop triage (`ps -a`, `logs`, `inspect .State`, override entrypoint) · a calm incident playbook.
- **Anim `docker-disk-fill`** — unbounded logs + dangling images + build cache fill the disk vs rotation and pruning keep it under a cap.
- **Anim `docker-crashloop-triage`** — restart loop → exit code → logs → inspect → run with overridden entrypoint → fix.

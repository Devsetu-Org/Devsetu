#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/docker.sh"

good=quickbyte/order-svc:1.7

wait_docker

[[ -n "$(answer broken-version)" ]] || fail "Fill every field in the Investigation tab, then Submit"
[[ "$(answer broken-version)" =~ ^v?1\.8$ ]] || fail "Investigation broken-version is not the broken release"
[[ -n "$(answer listen-address)" ]] || fail "Fill every field in the Investigation tab, then Submit"
[[ "$(answer listen-address | sed 's#^http://##')" == 127.0.0.1:8000 ]] \
  || fail "Investigation listen-address is not where the broken release's gunicorn listens (docker logs)"
ok "found the broken release and why"

image_exists "$good" || fail "$good is gone; don't delete the last good release"
image_exists quickbyte/order-svc:1.8 || fail "keep quickbyte/order-svc:1.8 for the post-mortem"
container_exists order-svc || fail "no container named order-svc"
[[ "$(inspect order-svc '{{.Config.Image}}')" == "$good" ]] \
  || fail "run order-svc from $good, by its version tag (it runs $(inspect order-svc '{{.Config.Image}}'))"
[[ "$(container_state order-svc)" == running ]] || fail "order-svc is not running"
[[ "$(inspect order-svc '{{.HostConfig.RestartPolicy.Name}}')" == unless-stopped ]] || fail "keep --restart unless-stopped"
[[ "$(published_port order-svc 8000)" == 8080 ]] || fail "publish order-svc on 8080"
[[ "$(box_json http://127.0.0.1:8080/health .version)" == v1.7 ]] || fail "http://127.0.0.1:8080/health doesn't report v1.7"
ok "order-svc rolled back to 1.7"

[[ "$(inspect quickbyte/order-svc:latest '{{.Id}}')" == "$(inspect "$good" '{{.Id}}')" ]] \
  || fail "quickbyte/order-svc:latest still points at the broken image; point it back at 1.7 (docker tag)"
ok "latest points at 1.7 again"

pass "order-svc is back on the last good release"

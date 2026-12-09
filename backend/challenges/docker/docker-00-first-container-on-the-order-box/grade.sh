#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/docker.sh"

wait_docker

[[ -n "$(answer docker-version)" ]] || fail "Fill every field in the Investigation tab, then Submit"
server="$(dk version -f '{{.Server.Version}}')"
[[ "$(answer docker-version)" == "$server" ]] \
  || fail "Investigation docker-version should be the Server (Engine) version, not the Client's"
ok "engine version"

[[ -n "$(answer alpine-image-id)" ]] || fail "Fill every field in the Investigation tab, then Submit"
img_id="$(dk images -q alpine:3.20 | head -n1 | tr -d '\r')"
[[ -n "$img_id" ]] || fail "alpine:3.20 is not on this host (unexpected)"
ans_img="$(answer alpine-image-id | tr -d '[:space:]')"
# Accept short or full ID (learner may paste either column from docker images).
case "$img_id" in
  "$ans_img"|${ans_img}*) ;;
  *)
    # Also allow when they pasted a longer id that starts with the short one.
    case "$ans_img" in
      "$img_id"|${img_id}*) ;;
      *) fail "Investigation alpine-image-id should be the image ID for alpine:3.20 from the image listing" ;;
    esac
    ;;
esac
ok "alpine image ID"

[[ -n "$(answer last-batch)" ]] || fail "Fill every field in the Investigation tab, then Submit"
[[ "$(answer last-batch)" == "$(in_box 'cat /root/.lab/last-batch')" ]] \
  || fail "Investigation last-batch should be the last 'processed batch …' line in dummy-1's logs (docker logs dummy-1)"
ok "last processed batch"
if container_exists dummy-1; then
  fail "dummy-1 still exists: remove it once you've read its logs (docker rm dummy-1)"
fi
ok "dummy-1 removed"

[[ "$(container_state scratchpad)" == running ]] \
  || fail "no running container named scratchpad (docker run -d --name scratchpad ...)"
[[ "$(inspect scratchpad '{{.Config.Image}}')" == alpine:3.20 ]] || fail "scratchpad must run the alpine:3.20 image"
[[ "$(inspect scratchpad '{{join .Config.Cmd " "}}')" == "sleep infinity" ]] \
  || fail "scratchpad's command must be: sleep infinity"
ok "scratchpad is running"

[[ -n "$(answer scratchpad-id)" ]] || fail "Fill every field in the Investigation tab, then Submit"
cid="$(inspect scratchpad '{{.Id}}')"
short="$(inspect scratchpad '{{.Id}}' | cut -c1-12)"
ans_cid="$(answer scratchpad-id | tr -d '[:space:]')"
case "$cid" in
  "$ans_cid"|${ans_cid}*) ;;
  *)
    case "$ans_cid" in
      "$cid"|"$short"|${short}*) ;;
      *) fail "Investigation scratchpad-id should be scratchpad's container ID from the container listing" ;;
    esac
    ;;
esac
ok "scratchpad ID"

pass "you can run, inspect and clean up containers"

#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/docker.sh"

name=dispatch
image=quickbyte/dispatch:v1.0

wait_docker

container_exists "$name" || fail "no container named $name"
[[ "$(inspect "$name" '{{.Config.Image}}')" == "$image" ]] \
  || fail "$name runs $(inspect "$name" '{{.Config.Image}}'); it must run $image (remove the old one first: docker rm)"
state="$(container_state "$name")"
[[ "$state" == running ]] || fail "$name is $state, not running (docker logs $name)"
ok "$name runs $image"

port="$(published_port "$name" 8000)"
[[ "$port" == 8080 ]] || fail "container port 8000 must be published on host port 8080 (-p 8080:8000)${port:+; it is on $port}"
version="$(box_json http://127.0.0.1:8080/health .version)" \
  || fail "GET http://127.0.0.1:8080/health failed from this host"
[[ "$version" == v1.0 ]] || fail "/health reports version $version; expected v1.0"
ok "published on 8080 and serving v1.0"

[[ -n "$(answer health-version)" ]] || fail "Fill every field in the Investigation tab, then Submit"
[[ "$(answer health-version)" == "$version" ]] \
  || fail "Investigation health-version should match GET /health (expected $version)"
ok "health version"

[[ -n "$(answer order-id)" ]] || fail "Fill every field in the Investigation tab, then Submit"
id="$(answer order-id)"
[[ "$id" =~ ^ORD-[0-9A-F]{8}$ ]] || fail "Investigation order-id should hold just the order_id, like ORD-1A2B3C4D"
logs="$(dk logs "$name" 2>&1)"
grep -q "created $id" <<<"$logs" \
  || fail "$id was not created by this container (POST http://127.0.0.1:8080/orders)"
ok "job $id placed"

pass "dispatch v1.0 runs in a container and takes jobs"

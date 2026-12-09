#!/usr/bin/env bash
source "$(dirname "${BASH_SOURCE[0]}")/../_lib/docker.sh"

net=quickbyte-net

wait_docker

[[ "$(inspect_jq "$net" '.Driver')" == bridge ]] || fail "no bridge network named $net (docker network create $net)"
ok "network $net"

networks() { inspect "$1" '{{range $n, $_ := .NetworkSettings.Networks}}{{println $n}}{{end}}' | grep -v '^$' | sort | tr '\n' ' '; }
for c in dispatch kitchen notification-service; do
  container_exists "$c" || fail "no container named $c"
  [[ "$(container_state "$c")" == running ]] || fail "$c is not running"
done
[[ "$(inspect notification-service '{{.Config.Image}}')" == devsetu/notification-service:v1.1 ]] \
  || fail "notification-service must run devsetu/notification-service:v1.1"
[[ " $(networks dispatch)" == *" $net "* ]] || fail "connect dispatch to $net"
[[ "$(networks kitchen)" == "$net " ]] \
  || fail "kitchen must be on $net only (it's on: $(networks kitchen)); disconnect it from bridge"
[[ "$(networks notification-service)" == "$net " ]] \
  || fail "start notification-service on $net only (--network $net); it's on: $(networks notification-service)"
[[ "$(published_port dispatch 8000)" == 8080 ]] || fail "dispatch must still publish 8080 (don't recreate it without -p 8080:8000)"
ok "containers on $net"

aliases="$(inspect_jq kitchen ".NetworkSettings.Networks[\"$net\"].Aliases // [] | join(\" \")")"
[[ " $aliases " == *" payments "* ]] || fail "give kitchen the alias payments on $net (--alias / --network-alias)"
ok "kitchen is also known as payments"

get() {
  dk exec dispatch python -c "import urllib.request; print(urllib.request.urlopen('$1', timeout=3).read().decode())" 2>/dev/null || true
}
[[ "$(get http://kitchen:8000/health)" == *'"status":"ok"'* ]] || fail "dispatch can't reach http://kitchen:8000/health"
[[ "$(get http://payments:8000/health)" == *'"status":"ok"'* ]] || fail "dispatch can't reach http://payments:8000/health"
[[ "$(get http://notification-service:8080/health)" == *'"status":"ok"'* ]] \
  || fail "dispatch can't reach http://notification-service:8080/health"
ok "dispatch reaches its neighbours by name"

[[ -n "$(answer payment-ip)" ]] || fail "Fill every field in the Investigation tab, then Submit"
[[ "$(answer payment-ip)" == "$(inspect_jq kitchen ".NetworkSettings.Networks[\"$net\"].IPAddress")" ]] \
  || fail "Investigation payment-ip is not kitchen's address on $net"
ok "kitchen's IP"

pass "the order services find each other by name on $net"

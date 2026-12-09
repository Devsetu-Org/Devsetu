#!/usr/bin/env bash
# Build and push every lab workload image as a multi-arch manifest.
# Learner nodes (labs-k8s) are Graviton / arm64; amd64 is kept so the same tags
# still run on x86 hosts (system-k8s, CI, local Intel machines).
#
# Usage (repo root, after `docker login`):
#   ./images/build-all.sh                          # build + push all images
#   ./images/build-all.sh dispatch           # just one image (all its tags)
#   NO_PUSH=1 ./images/build-all.sh                # build both arches, push nothing
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
REPO="${IMAGE_REPO:-devsetu}"
PLATFORMS="${IMAGE_PLATFORMS:-linux/amd64,linux/arm64}"
BUILDER="${BUILDX_BUILDER:-devlabs-multiarch}"

ALL_IMAGES="dispatch kitchen notification-service order-reconciliation slow-dispatch zombie-order-svc linux-lab docker-lab pypi-mirror nri-cgroup-rw spark-yarn-lab spark-k8s-lab projects-lab zuban-lsp"

# Each tag is also passed as APP_VERSION (the apps echo it on /health).
tags_for() {
  case "$1" in
    dispatch|order-svc) echo "v1.0 v1.1 v1.2" ;;
    kitchen|payment-handler) echo "v1.0 v1.1" ;;
    notification-service) echo "v1.0 v1.1" ;;
    order-reconciliation) echo "v1.0" ;;
    slow-dispatch|slow-order-svc) echo "1.0" ;;
    zombie-order-svc) echo "1.0" ;;
    linux-lab) echo "v0.7" ;;
    docker-lab) echo "v0.3" ;;
    pypi-mirror) echo "v0.1" ;;
    nri-cgroup-rw) echo "v0.1" ;;
    spark-yarn-lab) echo "v0.1" ;;
    spark-k8s-lab) echo "v0.1" ;;
    projects-lab) echo "v0.3" ;;
    zuban-lsp) echo "v0.2" ;;
    *) echo "unknown image: $1" >&2; return 1 ;;
  esac
}

# Context dir for an image name (order-svc is a legacy alias for dispatch).
context_for() {
  case "$1" in
    order-svc) echo "dispatch" ;;
    slow-order-svc) echo "slow-dispatch" ;;
    payment-handler) echo "kitchen" ;;
    *) echo "$1" ;;
  esac
}

# Multi-platform builds need the docker-container driver (default driver is single-arch).
if ! docker buildx inspect "$BUILDER" >/dev/null 2>&1; then
  echo "==> creating buildx builder $BUILDER"
  docker buildx create --name "$BUILDER" --driver docker-container >/dev/null
fi

if [[ -n "${NO_PUSH:-}" ]]; then
  OUTPUT=(--output type=cacheonly)
else
  OUTPUT=(--push)
fi

for image in ${*:-$ALL_IMAGES}; do
  ctx="$(context_for "$image")"
  for tag in $(tags_for "$image"); do
    ref="$REPO/$image:$tag"
    # Publish dispatch under both story name and legacy order-svc until later labs migrate.
    extra_tags=()
    if [[ "$image" == dispatch ]]; then
      extra_tags+=(-t "$REPO/order-svc:$tag")
    fi
    if [[ "$image" == slow-dispatch ]]; then
      extra_tags+=(-t "$REPO/slow-order-svc:$tag")
    fi
    if [[ "$image" == kitchen ]]; then
      extra_tags+=(-t "$REPO/payment-handler:$tag")
    fi
    echo "==> $ref ($PLATFORMS) [context=$ctx]"
    docker buildx build \
      --builder "$BUILDER" \
      --platform "$PLATFORMS" \
      --build-arg "APP_VERSION=$tag" \
      -t "$ref" \
      "${extra_tags[@]}" \
      "${OUTPUT[@]}" \
      "$ROOT/$ctx"
  done
done

if [[ -z "${NO_PUSH:-}" ]]; then
  echo ""
  echo "==> published; verify with:"
  echo "    docker buildx imagetools inspect $REPO/dispatch:v1.2"
fi

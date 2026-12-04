#!/usr/bin/env bash
# Recreate the DevSetu EKS cluster + lean managed node groups if missing, then wire
# app access + kubeconfig (local, and on the App EC2 via SSM — skip with
# EKS_SKIP_EC2_KUBECONFIG=1).
#
# Managed NGs (EKS_NODEGROUPS default): system-k8s + labs-spark-de (both created at
# Desired=0; platform half wakes system only). labs-k8s / labs-linux are not created.
#
# Platform half: wake system-k8s, pin add-ons, Kyverno, admission, Karpenter
# controller + system-elastic, lean learner NodePools (linux + spark-de), then
# Spark Platform install (Operator + API + History). PE Spark stays opt-in.
# Skip platform with EKS_SKIP_PLATFORM=1; skip only Spark Platform with
# EKS_SKIP_SPARK_PLATFORM=1. Does NOT delete an existing healthy cluster.
#
# Usage (from repo root, credentials that can manage EKS/IAM):
#   aws sso login --profile devlabs-admin && export AWS_PROFILE=devlabs-admin
#   ./deploy/eks/eks-recreate.sh
#   EKS_KUBECONFIG_OUT=/opt/devlabs/kube/k8s-lab.kubeconfig ./deploy/eks/eks-recreate.sh
#   EKS_SKIP_PLATFORM=1 ./deploy/eks/eks-recreate.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
# shellcheck source=env.sh
source "$ROOT/env.sh"
# shellcheck source=nodegroups.sh
source "$ROOT/nodegroups.sh"
eks_need_aws

# Lean learner elastic NodePools applied after the Karpenter controller so a lab
# open (pool-autoscale) can provision capacity. Skip with EKS_SKIP_LEAN_NODEPOOLS=1.
apply_lean_nodepools() {
  if [[ "${EKS_SKIP_LEAN_NODEPOOLS:-0}" == 1 ]]; then
    echo "==> skipped lean learner NodePools (EKS_SKIP_LEAN_NODEPOOLS=1)"
    return
  fi
  # Launch set only: Linux + Spark DE. PE Spark / Projects stay opt-in (eks-spark.sh up /
  # eks-projects.sh up) until those tracks go live.
  echo "==> lean learner NodePools (linux / spark-de)"
  for f in \
    "$ROOT/karpenter/nodepool-linux.yaml" \
    "$ROOT/karpenter/nodepool-spark-de.yaml"
  do
    echo "    apply $(basename "$f")"
    kubectl apply -f "$f"
  done
  kubectl get nodepool,ec2nodeclass 2>/dev/null || true
}

# Spark Platform needs static S3 keys for the spark-s3 secret. Ops often runs with
# SSO only — pull from backend/.env when the process env has no keys yet.
# Only export SPARK_S3_* into this shell. Dumping whole .env (set -a) injects
# AWS_ACCESS_KEY_ID=devlabs-app-s3 and overrides AWS_PROFILE for the later
# App EC2 SSM kubeconfig push.
maybe_source_spark_s3_env() {
  if [[ -n "${SPARK_S3_ACCESS_KEY:-${AWS_ACCESS_KEY_ID:-}}" && -n "${SPARK_S3_SECRET_KEY:-${AWS_SECRET_ACCESS_KEY:-}}" ]]; then
    return
  fi
  local env_file="$ROOT/../../backend/.env"
  if [[ -f "$env_file" ]]; then
    echo "==> sourcing S3 keys from backend/.env for Spark Platform"
    # shellcheck disable=SC1090
    eval "$(
      set -a
      source "$env_file"
      set +a
      printf 'export SPARK_S3_ACCESS_KEY=%q\n' "${SPARK_S3_ACCESS_KEY:-${AWS_ACCESS_KEY_ID:-${MINIO_ACCESS_KEY:-}}}"
      printf 'export SPARK_S3_SECRET_KEY=%q\n' "${SPARK_S3_SECRET_KEY:-${AWS_SECRET_ACCESS_KEY:-${MINIO_SECRET_KEY:-}}}"
    )"
  fi
}

install_spark_platform() {
  if [[ "${EKS_SKIP_SPARK_PLATFORM:-0}" == 1 ]]; then
    echo "==> skipped Spark Platform (EKS_SKIP_SPARK_PLATFORM=1)"
    return
  fi
  maybe_source_spark_s3_env
  echo "==> Spark Platform install (Operator + API + History)"
  "$ROOT/eks-spark-platform.sh" install
}

# Wake system-k8s, pin add-ons, then Kyverno / admission / Karpenter + lean
# NodePools + Spark Platform (Helm --wait needs a Ready system node).
ensure_platform() {
  if [[ "${EKS_SKIP_PLATFORM:-0}" == 1 ]]; then
    echo "==> skipped platform bring-up (EKS_SKIP_PLATFORM=1)"
    return
  fi
  if ! command -v helm >/dev/null 2>&1; then
    echo "helm not found (needed for Kyverno / Karpenter / Spark Operator). Install helm or set EKS_SKIP_PLATFORM=1" >&2
    exit 1
  fi
  if ! command -v kubectl >/dev/null 2>&1; then
    echo "kubectl not found (needed for platform bring-up). Install kubectl or set EKS_SKIP_PLATFORM=1" >&2
    exit 1
  fi

  export KUBECONFIG="${KUBECONFIG:-$EKS_KUBECONFIG_OUT}"

  echo "==> wake system-k8s (platform controllers need a Ready node)"
  EKS_WAKE_NODEGROUPS=system-k8s "$ROOT/eks-wake.sh"

  echo "==> waiting for a Ready system-k8s node"
  kubectl wait --for=condition=Ready node -l devlabs.io/pool=system --timeout=10m

  "$ROOT/eks-addon-placement.sh"
  "$ROOT/eks-kyverno.sh"
  "$ROOT/eks-admission.sh"
  # Controller + system-elastic; skip labs-elastic (k8s overflow is opt-in).
  # Then lean NodePools so lab start / pool-autoscale can buy nodes.
  echo "==> Karpenter controller + system-elastic (skip labs-elastic)"
  EKS_KARPENTER_LABS_POOL=0 "$ROOT/eks-karpenter.sh"
  apply_lean_nodepools
  install_spark_platform
}

create_cluster_if_needed() {
  if eks_cluster_exists; then
    echo "==> cluster $EKS_CLUSTER_NAME already exists"
    return
  fi
  echo "==> creating cluster $EKS_CLUSTER_NAME (version $EKS_VERSION)"
  aws eks create-cluster \
    --name "$EKS_CLUSTER_NAME" \
    --region "$AWS_REGION" \
    --kubernetes-version "$EKS_VERSION" \
    --role-arn "$EKS_CLUSTER_ROLE_ARN" \
    --resources-vpc-config "subnetIds=${EKS_SUBNET_IDS},endpointPublicAccess=true,endpointPrivateAccess=false" \
    --access-config authenticationMode=API_AND_CONFIG_MAP \
    >/dev/null
  eks_wait_cluster_active
}

ensure_addon() {
  local addon="$1"
  if aws eks describe-addon \
    --cluster-name "$EKS_CLUSTER_NAME" \
    --addon-name "$addon" \
    --region "$AWS_REGION" >/dev/null 2>&1; then
    echo "==> addon $addon already present"
    return
  fi
  echo "==> creating addon $addon"
  if [[ "$addon" == "vpc-cni" ]]; then
    aws eks create-addon \
      --cluster-name "$EKS_CLUSTER_NAME" \
      --addon-name "$addon" \
      --region "$AWS_REGION" \
      --configuration-values "$EKS_VPC_CNI_CONFIG" \
      --resolve-conflicts OVERWRITE >/dev/null || true
  elif [[ "$addon" == "aws-ebs-csi-driver" ]]; then
    # Pod Identity is required; without it ebs-plugin CrashLoops (no IMDS/IRSA creds).
    aws eks create-addon \
      --cluster-name "$EKS_CLUSTER_NAME" \
      --addon-name "$addon" \
      --region "$AWS_REGION" \
      --pod-identity-associations "serviceAccount=${EKS_EBS_CSI_SA},roleArn=${EKS_EBS_CSI_ROLE_ARN}" \
      --resolve-conflicts OVERWRITE >/dev/null || true
  else
    aws eks create-addon \
      --cluster-name "$EKS_CLUSTER_NAME" \
      --addon-name "$addon" \
      --region "$AWS_REGION" \
      --resolve-conflicts OVERWRITE >/dev/null || true
  fi
}

# Idempotent: applies EKS_VPC_CNI_CONFIG (prefix delegation + network policy agent) to an
# existing vpc-cni add-on. Prefix delegation is used cleanly only by newly launched nodes;
# running nodes keep their secondary IPs. The policy agent starts on every node right away.
ensure_vpc_cni_config() {
  local have
  have="$(aws eks describe-addon --cluster-name "$EKS_CLUSTER_NAME" --region "$AWS_REGION" \
    --addon-name vpc-cni --query 'addon.configurationValues' --output text 2>/dev/null || true)"
  if [[ "$have" == "$EKS_VPC_CNI_CONFIG" ]]; then
    echo "==> vpc-cni configuration up to date"
    return
  fi
  echo "==> vpc-cni: apply configuration (prefix delegation, network policy)"
  aws eks update-addon --cluster-name "$EKS_CLUSTER_NAME" --region "$AWS_REGION" \
    --addon-name vpc-cni --configuration-values "$EKS_VPC_CNI_CONFIG" \
    --resolve-conflicts PRESERVE >/dev/null
  aws eks wait addon-active --cluster-name "$EKS_CLUSTER_NAME" --region "$AWS_REGION" --addon-name vpc-cni
}

# Idempotent: covers "addon already existed without association" (e.g. older recreates).
ensure_ebs_csi_pod_identity() {
  echo "==> ensure EBS CSI Pod Identity ($EKS_EBS_CSI_NAMESPACE/$EKS_EBS_CSI_SA)"
  local existing
  existing="$(aws eks list-pod-identity-associations \
    --cluster-name "$EKS_CLUSTER_NAME" \
    --region "$AWS_REGION" \
    --namespace "$EKS_EBS_CSI_NAMESPACE" \
    --service-account "$EKS_EBS_CSI_SA" \
    --query 'associations[0].associationId' \
    --output text 2>/dev/null || true)"
  if [[ -n "$existing" && "$existing" != "None" ]]; then
    echo "    association exists ($existing)"
    return
  fi
  aws eks create-pod-identity-association \
    --cluster-name "$EKS_CLUSTER_NAME" \
    --region "$AWS_REGION" \
    --namespace "$EKS_EBS_CSI_NAMESPACE" \
    --service-account "$EKS_EBS_CSI_SA" \
    --role-arn "$EKS_EBS_CSI_ROLE_ARN" >/dev/null
  echo "    created → $EKS_EBS_CSI_ROLE_ARN"
}

create_cluster_if_needed

while IFS= read -r ng; do
  [[ -z "$ng" ]] && continue
  ensure_nodegroup "$ng"
done < <(eks_csv_to_lines "$EKS_NODEGROUPS")

for addon in vpc-cni coredns kube-proxy eks-pod-identity-agent metrics-server aws-ebs-csi-driver snapshot-controller; do
  ensure_addon "$addon"
done

ensure_vpc_cni_config
ensure_ebs_csi_pod_identity

"$ROOT/eks-access.sh"
"$ROOT/eks-kubeconfig.sh"
ensure_platform

ec2_kube_ok=1
if [[ "${EKS_SKIP_EC2_KUBECONFIG:-0}" == 1 ]]; then
  echo "==> skipped App EC2 kubeconfig (EKS_SKIP_EC2_KUBECONFIG=1)"
  ec2_kube_ok=0
else
  echo "==> App EC2 kubeconfig"
  # Soft-fail: platform is already up. Ops dashboard often runs as
  # devlabs-app-s3, which cannot ssm:SendCommand — that must not fail recreate.
  if ! "$ROOT/../../scripts/refresh-ec2-kubeconfig.sh"; then
    ec2_kube_ok=0
    echo "==> WARN: App EC2 kubeconfig push failed (needs AWS admin / ssm:SendCommand)." >&2
    echo "    Cluster + platform are up. Retry with admin:" >&2
    echo "      AWS_PROFILE=devlabs-admin ./scripts/refresh-ec2-kubeconfig.sh" >&2
    echo "    Or skip next time: EKS_SKIP_EC2_KUBECONFIG=1" >&2
  fi
fi

echo ""
echo "==> recreate complete"
if [[ "${EKS_SKIP_PLATFORM:-0}" == 1 ]]; then
  echo "    Platform skipped (EKS_SKIP_PLATFORM=1). Managed NGs still Desired=0."
  echo "    Then: wake system-k8s → eks-addon-placement.sh → eks-kyverno.sh → eks-admission.sh"
  echo "         → EKS_KARPENTER_LABS_POOL=0 ./deploy/eks/eks-karpenter.sh"
  echo "         → lean NodePools (linux / spark-de) → eks-spark-platform.sh install"
else
  echo "    system-k8s is up; add-ons pinned; Kyverno, admission, Karpenter controller + system-elastic,"
  echo "    lean NodePools (linux / spark-de), and Spark Platform (Operator + API + History) installed."
  echo "    labs-spark-de managed NG is Desired=0 (wake on lab start / spark-de wake)."
  echo "    Labs can start: pool-autoscale + Karpenter buy nodes from those NodePools."
  echo "    Set SPARK_PLATFORM_API_URL / SPARK_HISTORY_UI_URL on App EC2 from spark-platform status."
fi
echo "    Optional:"
echo "      ./deploy/eks/eks-spark-de.sh wake     # warm the Run base now (else wakes on lab open)"
echo "      ./deploy/eks/eks-spark.sh up          # PE Spark NodePool when ready (Projects use linux)"
echo "      ./deploy/eks/eks-karpenter.sh         # also apply labs-elastic (k8s overflow)"
if [[ "$ec2_kube_ok" == 1 ]]; then
  echo "    App EC2 kubeconfig was refreshed via SSM (backend restarted only if the endpoint changed)."
else
  echo "    App EC2 kubeconfig was NOT refreshed — run refresh-ec2-kubeconfig.sh with admin if the App needs the new endpoint."
fi

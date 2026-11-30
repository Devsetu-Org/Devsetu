#!/usr/bin/env node
/**
 * Local EKS ops dashboard (laptop + AWS admin profile).
 *
 *   aws sso login --profile devlabs-admin
 *   export AWS_PROFILE=devlabs-admin
 *   node deploy/eks/ops-dashboard/server.mjs
 *
 * Then open http://127.0.0.1:3920
 *
 * Binds localhost only. Runs deploy/eks scripts; one job at a time.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EKS_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(EKS_ROOT, '../..');
const PUBLIC = path.join(__dirname, 'public');
const HOST = '127.0.0.1';
const PORT = Number(process.env.EKS_OPS_PORT || 3920);

/** @type {Record<string, { label: string; section: string; summary: string; description: string; argv: string[]; env?: Record<string, string>; confirm?: string }>} */
const ACTIONS = {
  status: {
    label: 'Cluster status',
    section: 'control-plane',
    summary: 'Snapshot cluster, node groups, access, and add-ons.',
    description: [
      'Read-only drift check (deploy/eks/eks-status.sh). Does not change capacity.',
      'Prints: control-plane status/version/endpoint; every live managed node group (desired/min/max/instance types) — including spark-de, docker, kafka, not only EKS_NODEGROUPS; flags any EKS_NODEGROUPS entry that is missing; access entries; managed add-ons list.',
      'Use after sleep/wake/recreate or when something looks wrong. Needs AWS admin profile.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-status.sh')],
  },
  kubeconfig: {
    label: 'Refresh kubeconfig',
    section: 'control-plane',
    summary: 'Write local kubeconfig for kubectl.',
    description: [
      'Runs deploy/eks/eks-kubeconfig.sh: aws eks update-kubeconfig for the live cluster, then kubectl get ns as a smoke test.',
      'Default output is ./kube/k8s-lab.kubeconfig under the repo (EKS_KUBECONFIG_OUT). Relative paths resolve from the repo root.',
      'Run after recreate, SSO re-login, or when kubectl cannot reach the API. Needs a living control plane and admin creds.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-kubeconfig.sh')],
  },
  'wake-system': {
    label: 'Wake system-k8s',
    section: 'control-plane',
    summary: 'Scale system-k8s to Desired=1 (t4g.medium, maxPods 21).',
    description: [
      'Runs eks-wake.sh with EKS_WAKE_NODEGROUPS=system-k8s only. Scales the managed group to Desired=1 / max=1 (t4g.medium, maxPods 21, CriticalAddonsOnly + pool=system). Default EKS_WAKE_NODEGROUPS in env.sh is already system-only — labs-spark-de stays Desired=0 until spark-de wake / lab open.',
      'A 2nd system node comes from Karpenter system-elastic (t4g.small, same pool/taint, maxPods 21) when the medium is full — that NodePool is installed by Karpenter, not by this wake.',
      'Platform that must land here: CoreDNS, metrics-server, EBS CSI controller, Karpenter controller, Kyverno, Spark Platform API/History/Operator. Without a Ready system node those sit Pending and DNS breaks. Follow with Pin add-ons if not already done.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-wake.sh')],
    env: { EKS_WAKE_NODEGROUPS: 'system-k8s' },
  },
  'sleep-system': {
    label: 'Sleep system-k8s',
    section: 'control-plane',
    summary: 'Scale system-k8s to Desired=0.',
    description: [
      'Runs eks-sleep.sh with EKS_NODEGROUPS=system-k8s only → Desired=0. Control plane stays up (~$73/mo). Learner NGs and Karpenter NodePools are untouched (system-elastic NodeClaims may remain until consolidation if that pool is still applied).',
      'Anything pinned to pool=system (CoreDNS, controllers, Karpenter, Kyverno, Spark Platform) goes Pending until you wake system again.',
      'Use to cut system-node spend overnight while keeping the API server. Full cluster sleep (all EKS_NODEGROUPS) is a different path — not this button.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-sleep.sh')],
    env: { EKS_NODEGROUPS: 'system-k8s' },
  },
  'addon-placement': {
    label: 'Pin add-ons to system',
    section: 'control-plane',
    summary: 'Pin CoreDNS and controllers to system-k8s.',
    description: [
      'Runs eks-addon-placement.sh. Updates EKS managed add-on configurationValues with nodeSelector pool=system for: coredns, metrics-server, snapshot-controller, and aws-ebs-csi-driver (controller only). Waits until each add-on is ACTIVE.',
      'DaemonSets (aws-node / VPC CNI, kube-proxy, ebs-csi-node, pod-identity-agent) still run on every node — intentional.',
      'Prerequisite: at least one Ready system node. Pinning while Desired=0 leaves CoreDNS Pending (no cluster DNS). Idempotent; safe after recreate.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-addon-placement.sh')],
  },
  kyverno: {
    label: 'Install Kyverno',
    section: 'control-plane',
    summary: 'Kyverno + learner do-not-disrupt policy.',
    description: [
      'Runs eks-kyverno.sh: Helm upgrade/install Kyverno (admission controller only; background/cleanup/reports off) into namespace kyverno on system-k8s (CriticalAddonsOnly toleration).',
      'Applies MutatingPolicy learner-pods-do-not-disrupt: every Pod in ns-* gets karpenter.sh/do-not-disrupt=true so Karpenter will not consolidate mid-lab pods. Waits until the policy reports ready.',
      'When generateMutatingAdmissionPolicy is enabled in values, Kyverno may emit a native MutatingAdmissionPolicy; otherwise enforcement is via the Kyverno webhook. Needs Helm, kubectl, Ready system node.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-kyverno.sh')],
  },
  admission: {
    label: 'Apply admission policies',
    section: 'control-plane',
    summary: 'Reject over-quota learner workloads at apply time.',
    description: [
      'Runs eks-admission.sh: kubectl apply of deploy/eks/admission/learner-resource-policies.yaml (native ValidatingAdmissionPolicies / CEL in the API server — no webhook). Then prints type-check warnings for dl-learner-* policies if any.',
      'Policies parameterize on each learner ns’s dl-lab-quota ResourceQuota and dl-lab-limits LimitRange (written by the backend on lab open). Rejects Deployments/StatefulSets/scale/HPA above pod quota; pod templates/CronJobs with requests/limits above LimitRange max or requests above limits. Namespaces without those objects are skipped.',
      'ResourceQuota alone only stops Pods — these fail fast at apply/scale. Needs kubectl + kubeconfig only; no worker node.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-admission.sh')],
  },
  recreate: {
    label: 'Recreate cluster + system platform',
    section: 'control-plane',
    summary: 'Create/repair cluster; system + Karpenter + Spark Platform + lean pools.',
    description: [
      'Idempotent bring-up after destroy (or repair if the cluster already exists — it never deletes a healthy cluster). Runs deploy/eks/eks-recreate.sh.',
      'Creates the EKS control plane if missing, then ensures managed node groups in EKS_NODEGROUPS (default: system-k8s, labs-spark-de) at Desired=0 with launch templates. Does not create labs-k8s or labs-linux. Installs/ensures add-ons: vpc-cni (prefix delegation + network policy), coredns, kube-proxy, eks-pod-identity-agent, metrics-server, aws-ebs-csi-driver (Pod Identity), snapshot-controller. Wires app Access Entry and writes local kubeconfig.',
      'Platform half (unless EKS_SKIP_PLATFORM=1): wakes system-k8s to Desired=1, waits for Ready, pins add-ons to pool=system, installs Kyverno + learner do-not-disrupt, applies admission policies, installs Karpenter (controller + system-elastic; skips labs-elastic), applies lean NodePools labs-linux-elastic + labs-spark-de-elastic, then runs Spark Platform install (Kubeflow Spark Operator + Platform API + History Server in ns spark — same as Archive → Spark Platform install). Needs arm64 images already in ECR and S3 keys (process env or backend/.env). Skip only Spark Platform with EKS_SKIP_SPARK_PLATFORM=1. labs-spark-de stays Desired=0 until wake/lab open.',
      'Finally refreshes App EC2 kubeconfig via SSM (skip with EKS_SKIP_EC2_KUBECONFIG=1). Needs AWS admin, Helm, kubectl. Confirm by typing recreate.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-recreate.sh')],
    confirm: 'recreate',
  },
  destroy: {
    label: 'Destroy cluster',
    section: 'control-plane',
    summary: 'Delete all NGs + EKS control plane (~$73/mo stops).',
    description: [
      'Runs deploy/eks/eks-destroy.sh --yes. Stops EKS control-plane billing. Does not touch App EC2, S3, IAM, or learner homes on the App host.',
      'Order: if Karpenter is present, delete balloon Deployments, all NodePools/NodeClaims (so Karpenter EC2 is terminated), helm-uninstall the controller, then terminate any leftover instances tagged karpenter.sh/nodepool. Then deletes every live managed node group on the cluster (not only EKS_NODEGROUPS — includes spark-de, docker, kafka, …), waits until none remain, then deletes the cluster and waits for it to disappear.',
      'Preserved for recreate: App EC2, S3, IAM roles/users, launch templates, Karpenter CloudFormation / discovery tags when present. Dashboard confirm token is the cluster name (devlabs).',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-destroy.sh'), '--yes'],
    confirm: 'devlabs',
  },
  karpenter: {
    label: 'Install Karpenter',
    section: 'karpenter',
    summary: 'Controller + system-elastic (+ labs-elastic).',
    description: [
      'Runs eks-karpenter.sh. Upstream CloudFormation (node role, controller policies, interruption queue), Pod Identity for kube-system/karpenter, EC2_LINUX access entry for Karpenter nodes, discovery tags on subnets + cluster SG.',
      'Helm-installs the controller into kube-system on system-k8s (replicas=1, CriticalAddonsOnly). Always applies system-elastic (t4g.small overflow; managed system stays max=1 medium). Then applies labs-elastic (k8s-lab overflow) unless EKS_KARPENTER_LABS_POOL=0.',
      'Balloon Deployments are not applied; leftover dl-balloon / dl-balloon-reserved are removed. Linux / Docker / Spark / Kafka / Projects / Spark-DE each have their own NodePools — run those * elastic (up) actions separately. Needs Ready system-k8s (Helm --wait).',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-karpenter.sh')],
  },
  'karpenter-controller-only': {
    label: 'Karpenter controller only',
    section: 'karpenter',
    summary: 'Controller + system-elastic; skip labs-elastic.',
    description: [
      'Same as Install Karpenter with EKS_KARPENTER_LABS_POOL=0: IAM/Helm/discovery + system-elastic, but skips labs-elastic. Recreate already runs this, then applies lean learner NodePools (linux / spark-de).',
      'Use to reinstall/upgrade the controller alone, or after EKS_SKIP_PLATFORM=1 recreate when you still need Karpenter without k8s-lab overflow.',
      'Lean NodePools are not re-applied here — use recreate or the per-track up actions. Needs a Ready system node.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-karpenter.sh')],
    env: { EKS_KARPENTER_LABS_POOL: '0' },
  },
  'linux-base': {
    label: 'Linux base',
    section: 'linux',
    summary: 'Rollback: labs-linux → 1 + NRI + seccomp.',
    description: [
      'eks-linux.sh base: create labs-linux NG + launch template if missing, scale Desired=1, wait for Ready pool=linux, then install NRI cgroup-rw + box seccomp DaemonSets.',
      'Lean launch is elastic-only (managed NG stays Desired=0). This base path is rollback / emergency always-on capacity. NRI (systemd as PID 1 in user-ns boxes) and seccomp are required before boxes start; DaemonSets select pool=linux so Karpenter elastic nodes pick them up.',
      'Day-to-day: prefer Linux elastic (up) or Linux wake. Needs AWS admin + kubectl.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-linux.sh'), 'base'],
  },
  'linux-up': {
    label: 'Linux elastic (up)',
    section: 'linux',
    summary: 'Apply labs-linux-elastic NodePool only.',
    description: [
      'eks-linux.sh up: apply Karpenter EC2NodeClass + NodePool labs-linux-elastic. Pending Linux/Git boxes and Projects Runs cause Karpenter to buy matching Graviton nodes (same pool label/taint); empty nodes consolidate away. Does not scale the managed NG.',
      'Does not install NRI/seccomp — those come from Linux wake (or base). Cleans legacy labs-linux NodePool / dl-linux-warm leftovers from older layouts; waits if a prior down is still deleting the NodePool.',
      'Prerequisite: Karpenter controller (Install Karpenter or controller-only). Shared by Linux, Git, and Projects. Recreate already applies this NodePool.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-linux.sh'), 'up'],
  },
  'linux-wake': {
    label: 'Linux wake',
    section: 'linux',
    summary: 'Elastic-only: plugins + labs-linux-elastic.',
    description: [
      'eks-linux.sh wake (default): re-applies NRI + seccomp, then up (labs-linux-elastic). Does not scale managed labs-linux (Desired stays 0) — lean / elastic-only pilot.',
      'Set EKS_LINUX_WAKE_BASE=1 to also scale labs-linux → 1 (old always-on behaviour). App pool-autoscale unparks the NodePool on lab start when POOL_AUTOSCALE=1.',
      'Needs kubectl; AWS admin only if WAKE_BASE=1. Elastic needs Karpenter present.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-linux.sh'), 'wake'],
  },
  'linux-sleep': {
    label: 'Linux sleep',
    section: 'linux',
    summary: 'Park elastic and labs-linux → 0.',
    description: [
      'eks-linux.sh sleep: patch labs-linux-elastic cpu limit → 0 and delete its NodeClaims (Karpenter terminates those EC2), then scale labs-linux → Desired=0. system-k8s and the control plane are untouched.',
      'NRI/seccomp DaemonSets stay installed but have nowhere to run until wake. Open Linux labs sit Pending.',
      'Bring capacity back with Linux wake (elastic-only default) or Linux base for a warm managed node.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-linux.sh'), 'sleep'],
  },
  'linux-spike': {
    label: 'Linux spike check',
    section: 'linux',
    summary: 'base + spike boxes + capability checks.',
    description: [
      'eks-linux.sh spike: runs base (NG + NRI + seccomp), applies deploy/eks/linux/spike.yaml, waits for spike pods Ready, then runs in-box checks (user namespace, systemd, sudo, mounts, seccomp, …).',
      'Use after launch-template / NRI / seccomp changes before learners hit the pool.',
      'Needs published multi-arch devsetu/linux-lab (./images/build-all.sh linux-lab). First run may spend minutes pulling.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-linux.sh'), 'spike'],
  },
  'linux-down': {
    label: 'Linux down',
    section: 'linux',
    summary: 'Tear down spike, plugins, elastic; sleep NG.',
    description: [
      'eks-linux.sh down: delete spike namespace; remove NRI + seccomp DaemonSets and seccomp ConfigMap; delete labs-linux-elastic NodePool/EC2NodeClass; sleep labs-linux → 0.',
      'Stronger than sleep — plugins are gone. Linux labs need wake (or base + up) again. Confirm by typing down. Prefer sleep to park capacity and keep plugins.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-linux.sh'), 'down'],
    confirm: 'down',
  },
  'docker-base': {
    label: 'Docker base',
    section: 'docker',
    summary: 'Rollback: labs-docker → 1 + plugins + mirror.',
    description: [
      'eks-docker.sh base: create labs-docker NG + LT if missing, scale Desired=1, wait for Ready pool=docker, then NRI + docker-box seccomp + registry mirror (mirror on system-k8s).',
      'Lean launch is elastic-only (managed NG Desired=0). This base path is rollback / emergency warm capacity. NRI/seccomp select pool=docker so elastic nodes pick them up; boxes pull Hub via the mirror.',
      'Day-to-day: prefer Docker elastic (up) or Docker wake. Needs AWS admin, kubectl, Ready system for the mirror.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-docker.sh'), 'base'],
  },
  'docker-up': {
    label: 'Docker elastic (up)',
    section: 'docker',
    summary: 'Apply labs-docker-elastic NodePool only.',
    description: [
      'eks-docker.sh up: apply Karpenter EC2NodeClass + NodePool labs-docker-elastic only. Pending Docker boxes → Karpenter buys matching Graviton nodes; empty consolidates away. Does not scale the managed NG.',
      'Does not install NRI/seccomp/mirror — those come from Docker wake (or base). Waits if a prior down is still deleting the NodePool.',
      'Prerequisite: Karpenter controller. This is the lean Docker capacity path.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-docker.sh'), 'up'],
  },
  'docker-wake': {
    label: 'Docker wake',
    section: 'docker',
    summary: 'Elastic-only: plugins + mirror + labs-docker-elastic.',
    description: [
      'eks-docker.sh wake (default): re-applies NRI + seccomp + registry mirror, then up (labs-docker-elastic). Does not scale managed labs-docker (Desired stays 0) — elastic-only pilot.',
      'Set EKS_DOCKER_WAKE_BASE=1 to also scale labs-docker → 1 (old always-on behaviour). Mirror needs a Ready system node.',
      'Needs kubectl; AWS admin only if WAKE_BASE=1. Elastic needs Karpenter present.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-docker.sh'), 'wake'],
  },
  'docker-sleep': {
    label: 'Docker sleep',
    section: 'docker',
    summary: 'Park elastic and labs-docker → 0.',
    description: [
      'eks-docker.sh sleep: patch labs-docker-elastic cpu → 0 + delete NodeClaims, then labs-docker → Desired=0. system-k8s untouched; mirror stays installed on system.',
      'NRI/seccomp have nowhere to run until wake. Open Docker labs sit Pending.',
      'Bring back with Docker wake (elastic-only default) or Docker base for a warm managed node.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-docker.sh'), 'sleep'],
  },
  'docker-spike': {
    label: 'Docker spike check',
    section: 'docker',
    summary: 'base + spike box + capability checks.',
    description: [
      'eks-docker.sh spike: runs base (NG + NRI + seccomp + mirror), applies deploy/eks/docker/spike.yaml, waits Ready, then in-box checks (user-ns, systemd, dockerd, seccomp, mirror pull, …).',
      'Use after launch-template / NRI / seccomp / mirror changes before learners hit the pool.',
      'Needs published multi-arch devsetu/docker-lab (./images/build-all.sh docker-lab). First run may spend minutes pulling.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-docker.sh'), 'spike'],
  },
  'docker-down': {
    label: 'Docker down',
    section: 'docker',
    summary: 'Tear down spike, plugins, mirror, elastic; sleep NG.',
    description: [
      'eks-docker.sh down: delete spike ns; remove NRI + seccomp DaemonSets/ConfigMap; delete dl-mirror namespace (mirror + cache volume); delete labs-docker-elastic; sleep labs-docker → 0.',
      'Stronger than sleep — plugins and mirror are gone. Confirm by typing down. Prefer sleep to park capacity and keep plugins/mirror.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-docker.sh'), 'down'],
    confirm: 'down',
  },
  'kafka-base': {
    label: 'Kafka base',
    section: 'kafka',
    summary: 'labs-kafka Desired=1 (t4g.medium).',
    description: [
      'eks-kafka.sh base: create labs-kafka NG + LT if missing, scale Desired=1, wait for Ready pool=kafka. Tainted so only Kafka lab pods schedule there. ~3 concurrent kafka-3 labs fit on one t4g.medium.',
      'Not in EKS_NODEGROUPS — default cluster sleep/wake leave it alone; park with Kafka sleep / down. Does not apply labs-kafka-elastic (use Kafka up).',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-kafka.sh'), 'base'],
  },
  'kafka-up': {
    label: 'Kafka elastic (up)',
    section: 'kafka',
    summary: 'Apply labs-kafka-elastic NodePool only.',
    description: [
      'eks-kafka.sh up: apply Karpenter EC2NodeClass + NodePool labs-kafka-elastic. Overflow when the managed base is full; empty consolidates away. Does not scale the NG.',
      'Prerequisite: Karpenter controller. Waits if a prior down is still deleting the NodePool.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-kafka.sh'), 'up'],
  },
  'kafka-wake': {
    label: 'Kafka wake',
    section: 'kafka',
    summary: 'labs-kafka → 1, then elastic if Karpenter exists.',
    description: [
      'eks-kafka.sh wake: scale labs-kafka → 1, wait Ready, then up when Karpenter CRDs exist (otherwise base node only).',
      'Restores always-on base + overflow after sleep. Prefer Kafka base if you only want the managed node.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-kafka.sh'), 'wake'],
  },
  'kafka-sleep': {
    label: 'Kafka sleep',
    section: 'kafka',
    summary: 'Park elastic and labs-kafka → 0.',
    description: [
      'eks-kafka.sh sleep: labs-kafka-elastic cpu → 0 + delete NodeClaims, then labs-kafka → Desired=0. system-k8s untouched.',
      'Open Kafka labs sit Pending. Bring back with Kafka wake or Kafka base.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-kafka.sh'), 'sleep'],
  },
  'kafka-trial': {
    label: 'Kafka trial',
    section: 'kafka',
    summary: 'Base + three-broker spike, then measure.',
    description: [
      'eks-kafka.sh trial: base, apply deploy/eks/kafka/trial-kafka3.yaml, wait Ready, wait until all three brokers log started, settle, then measure (kubectl top + cgroup + CLI create/describe/quorum).',
      'Use after heap / cleaner / LT changes. Needs apache/kafka pullable on the node.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-kafka.sh'), 'trial'],
  },
  'kafka-measure': {
    label: 'Kafka measure',
    section: 'kafka',
    summary: 'Re-sample the running trial spike.',
    description: [
      'eks-kafka.sh measure: kubectl top + cgroup memory.current on dl-kafka-spike/kafka-3 containers, plus a short CLI create/describe/quorum. Does not recreate the spike.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-kafka.sh'), 'measure'],
  },
  'kafka-down': {
    label: 'Kafka down',
    section: 'kafka',
    summary: 'Tear down trial spike + elastic; sleep NG.',
    description: [
      'eks-kafka.sh down: delete dl-kafka-spike; delete labs-kafka-elastic NodePool/EC2NodeClass; sleep labs-kafka → 0.',
      'Stronger than sleep — elastic definition removed. Confirm by typing down. Prefer sleep to park and keep the NodePool.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-kafka.sh'), 'down'],
    confirm: 'down',
  },
  'spark-base': {
    label: 'Spark base',
    section: 'spark',
    summary: 'labs-spark Desired=1 (t4g.medium).',
    description: [
      'eks-spark.sh base: create labs-spark NG + LT if missing, scale Desired=1, wait Ready pool=spark. Tainted for Platforms Engineer Spark labs (sandboxType spark).',
      'Not in EKS_NODEGROUPS — park with Spark sleep / down. Does not apply labs-spark-elastic (use Spark up).',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-spark.sh'), 'base'],
  },
  'spark-up': {
    label: 'Spark elastic (up)',
    section: 'spark',
    summary: 'Apply labs-spark-elastic NodePool only.',
    description: [
      'eks-spark.sh up: apply Karpenter labs-spark-elastic. Overflow when the managed base is full; empty consolidates away. Does not scale the NG.',
      'Prerequisite: Karpenter controller.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-spark.sh'), 'up'],
  },
  'spark-wake': {
    label: 'Spark wake',
    section: 'spark',
    summary: 'labs-spark → 1, then elastic if Karpenter exists.',
    description: [
      'eks-spark.sh wake: scale labs-spark → 1, then up when Karpenter CRDs exist (otherwise base node only).',
      'Restores always-on base + overflow after sleep. Prefer Spark base for the managed node alone.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-spark.sh'), 'wake'],
  },
  'spark-sleep': {
    label: 'Spark sleep',
    section: 'spark',
    summary: 'Park elastic and labs-spark → 0.',
    description: [
      'eks-spark.sh sleep: labs-spark-elastic cpu → 0 + delete NodeClaims, then labs-spark → Desired=0. system-k8s untouched.',
      'Open PE Spark labs sit Pending. Bring back with Spark wake or Spark base.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-spark.sh'), 'sleep'],
  },
  'spark-down': {
    label: 'Spark down',
    section: 'spark',
    summary: 'Delete elastic NodePool; sleep NG.',
    description: [
      'eks-spark.sh down: delete labs-spark-elastic NodePool/EC2NodeClass, then labs-spark → Desired=0.',
      'Stronger than sleep — elastic definition removed. Confirm by typing down. Prefer sleep to park and keep the NodePool.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-spark.sh'), 'down'],
    confirm: 'down',
  },
  'spark-de-base': {
    label: 'Spark DE base (Run)',
    section: 'spark-de',
    summary: 'Warm NG labs-spark-de Desired=1 (t4g.small, tier=base).',
    description: [
      'eks-spark-de.sh base: create labs-spark-de + LT if missing, scale Desired=1 / max=1 (t4g.small, maxPods 10 ≈ 2 concurrent Runs), wait Ready pool=spark-de,tier=base.',
      'App sparkJobs pins mode=run → tier=base. Submit never lands here (tier=elastic on the medium NodePool). Idle sleep of this NG needs POOL_AUTOSCALE_ALL=1 (off by default so Runs stay warm).',
      'In EKS_NODEGROUPS — recreate creates the NG at Desired=0; wake/base scale it to 1. Pair with Spark DE elastic (applied by recreate lean NodePools, or up). Park with Spark DE sleep / down.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-spark-de.sh'), 'base'],
  },
  'spark-de-up': {
    label: 'Spark DE elastic (Submit)',
    section: 'spark-de',
    summary: 'Apply labs-spark-de-elastic (t4g.medium, tier=elastic).',
    description: [
      'eks-spark-de.sh up: apply Karpenter labs-spark-de-elastic (tier=elastic, up to one t4g.medium, maxPods 8, cpu limit 2). App pins mode=submit → tier=elastic so Submit never schedules on the small Run base. Empty consolidates after 5m.',
      'Does not scale the managed NG. Prerequisite: Karpenter controller. Launch path: base then up.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-spark-de.sh'), 'up'],
  },
  'spark-de-wake': {
    label: 'Spark DE wake',
    section: 'spark-de',
    summary: 'labs-spark-de → 1 (small), then elastic if Karpenter exists.',
    description: [
      'eks-spark-de.sh wake: scale labs-spark-de → 1, wait Ready tier=base, then up when Karpenter CRDs exist (otherwise Run base only).',
      'Leave POOL_AUTOSCALE_ALL unset/off so the Run base is not auto-parked. Restores Submit overflow after sleep.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-spark-de.sh'), 'wake'],
  },
  'spark-de-sleep': {
    label: 'Spark DE sleep',
    section: 'spark-de',
    summary: 'Park elastic and labs-spark-de → 0.',
    description: [
      'eks-spark-de.sh sleep: labs-spark-de-elastic cpu → 0 + delete NodeClaims, then labs-spark-de → Desired=0. Does not touch system-k8s, PE labs-spark, or the control plane.',
      'DE Run/Submit wait on ensurePoolAwake until the base is back (or fail if pool-autoscale is off).',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-spark-de.sh'), 'sleep'],
  },
  'spark-de-down': {
    label: 'Spark DE down',
    section: 'spark-de',
    summary: 'Delete elastic NodePool; sleep NG.',
    description: [
      'eks-spark-de.sh down: delete labs-spark-de-elastic NodePool/EC2NodeClass, then labs-spark-de → Desired=0.',
      'Stronger than sleep — elastic definition removed. Confirm by typing down. Prefer sleep to park and keep the NodePool.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-spark-de.sh'), 'down'],
    confirm: 'down',
  },
  'spark-platform-deploy': {
    label: 'Spark Platform deploy',
    section: 'spark-platform',
    summary: 'Build arm64 ECR images + install Operator/API/History.',
    description: [
      'eks-spark-platform.sh deploy: build+push linux/arm64 Platform API + Spark S3A images to ECR (default tags eks-arm64 / 3.5.3-s3a-arm64), then same as install.',
      'Operator / API / History on system-k8s (ns spark). Jobs use SPARK_NODE_POOL=spark-de (Run→tier=base, Submit→tier=elastic). Ensures s3a://devlabs-data/spark-events/ exists; creates spark-s3 secret; waits for Internal NLBs and re-applies API with HISTORY_UI_URL.',
      'Needs Docker, Helm, AWS admin (ECR), and AWS_ACCESS_KEY_ID/SECRET (or SPARK_S3_*) in the process env. Then set SPARK_PLATFORM_API_URL / SPARK_HISTORY_UI_URL on App EC2 from status.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-spark-platform.sh'), 'deploy'],
  },
  'spark-platform-install': {
    label: 'Spark Platform install',
    section: 'spark-platform',
    summary: 'Operator + API + History (images already in ECR).',
    description: [
      'eks-spark-platform.sh install: Helm Spark Operator (chart 2.5.1) + RBAC + History + Platform API into ns spark — no image rebuild. Pins jobs to pool=spark-de.',
      'Creates spark-s3 from env keys; put-object ensures the S3 event-log prefix exists (HistoryServer needs it); waits for Internal NLBs; re-applies API so HISTORY_UI_URL gets the real hostname.',
      'Recreate cluster + system platform already runs this step. Use here to reinstall/upgrade alone. Assumes arm64 tags already in ECR (use deploy once if missing). Prerequisite: Ready system-k8s. Set SPARK_PLATFORM_API_URL from status.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-spark-platform.sh'), 'install'],
  },
  'spark-platform-status': {
    label: 'Spark Platform status',
    section: 'spark-platform',
    summary: 'Pods, Internal NLB URLs, /api/health + /api/config.',
    description: [
      'eks-spark-platform.sh status: nodes with pool in (spark-de,system); deploy/po/svc in ns spark; prints SPARK_PLATFORM_API_URL / SPARK_HISTORY_UI_URL / EVENT_LOG_DIR; curls /api/health and /api/config when the NLB is reachable.',
      'Laptop curl often fails (private Internal NLB); App EC2 in the VPC can use those URLs.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-spark-platform.sh'), 'status'],
  },
  'spark-platform-down': {
    label: 'Spark Platform down',
    section: 'spark-platform',
    summary: 'Uninstall Operator + Platform workloads.',
    description: [
      'eks-spark-platform.sh down: delete deploy/svc spark-platform-api + spark-history, secret spark-s3, rolebinding/role/sa spark-platform-api; helm uninstall spark-operator. Leaves ns spark and CRDs.',
      'Does not park labs-spark-de / elastic — use Spark DE sleep. Confirm by typing down.',
    ].join('\n\n'),
    argv: [path.join(EKS_ROOT, 'eks-spark-platform.sh'), 'down'],
    confirm: 'down',
  },
};

/**
 * Day-to-day launch ops on the Home view. Everything else is under Archive.
 * Aligns with lean launch: system + linux (Git/Linux/Projects) + spark PE + spark-de.
 * Spark Platform install runs inside recreate; its section lives under Archive.
 */
const HOME_ACTION_IDS = new Set([
  'status',
  'kubeconfig',
  'wake-system',
  'sleep-system',
  'recreate',
  'destroy',
  'linux-up',
  'linux-wake',
  'linux-sleep',
  'spark-base',
  'spark-up',
  'spark-wake',
  'spark-sleep',
  'spark-de-base',
  'spark-de-up',
  'spark-de-wake',
  'spark-de-sleep',
]);

/**
 * @typedef {{ id: string; action: string; status: string; startedAt: number; endedAt: number | null; log: string; exitCode: number | null }} Job
 */

/** @type {Job | null} */
let job = null;
/** Last finished (or in-flight) job per action id. */
/** @type {Record<string, Job>} */
const lastByAction = {};

function commandLine(a) {
  const envBits = Object.entries(a.env || {})
    .map(([k, v]) => `${k}=${v}`)
    .join(' ');
  const rel = a.argv
    .map((p, i) => (i === 0 ? `./deploy/eks/${path.basename(p)}` : p))
    .join(' ');
  return envBits ? `${envBits} ${rel}` : rel;
}

function scriptAbsPath(actionId) {
  const def = ACTIONS[actionId];
  if (!def) return null;
  return path.resolve(def.argv[0]);
}

function scriptRelPath(actionId) {
  const abs = scriptAbsPath(actionId);
  if (!abs) return null;
  return path.relative(REPO_ROOT, abs);
}

function readActionScript(actionId) {
  const abs = scriptAbsPath(actionId);
  if (!abs) {
    const err = new Error(`unknown action: ${actionId}`);
    err.status = 404;
    throw err;
  }
  const resolved = path.resolve(abs);
  if (!resolved.startsWith(EKS_ROOT + path.sep) && resolved !== EKS_ROOT) {
    const err = new Error('path not allowed');
    err.status = 403;
    throw err;
  }
  if (!fs.existsSync(resolved)) {
    const err = new Error(`file not found: ${resolved}`);
    err.status = 404;
    throw err;
  }
  return {
    action: actionId,
    path: scriptRelPath(actionId),
    absPath: resolved,
    content: fs.readFileSync(resolved, 'utf8'),
  };
}

function hasBin(cmd) {
  const r = spawnSync('which', [cmd], { encoding: 'utf8' });
  return r.status === 0 && Boolean((r.stdout || '').trim());
}

function openInEditor(actionId) {
  const file = readActionScript(actionId);
  /** @type {[string, string[]][]} */
  const candidates = [];
  if (hasBin('cursor')) candidates.push(['cursor', [file.absPath]]);
  if (hasBin('code')) candidates.push(['code', [file.absPath]]);
  if (process.platform === 'darwin') {
    candidates.push(['open', ['-a', 'Cursor', file.absPath]]);
  }

  for (const [cmd, args] of candidates) {
    const child = spawn(cmd, args, {
      cwd: REPO_ROOT,
      detached: true,
      stdio: 'ignore',
    });
    child.unref();
    return { opened: true, via: cmd, path: file.path, absPath: file.absPath };
  }

  const err = new Error(
    'Could not open editor (tried cursor, code, open -a Cursor). Open the path manually.',
  );
  err.status = 500;
  err.path = file.path;
  err.absPath = file.absPath;
  throw err;
}

function catalog() {
  return Object.entries(ACTIONS).map(([id, a]) => ({
    id,
    label: a.label,
    section: a.section,
    description: a.description,
    summary: a.summary,
    command: commandLine(a),
    scriptPath: scriptRelPath(id),
    confirm: a.confirm || null,
    home: HOME_ACTION_IDS.has(id),
  }));
}

function jobForAction(actionId) {
  if (job && job.action === actionId) return job;
  return lastByAction[actionId] || null;
}

function remember(j) {
  lastByAction[j.action] = j;
}

function startJob(actionId, confirm) {
  const def = ACTIONS[actionId];
  if (!def) {
    const err = new Error(`unknown action: ${actionId}`);
    err.status = 400;
    throw err;
  }
  if (job && job.status === 'running') {
    const err = new Error('another job is already running');
    err.status = 409;
    throw err;
  }
  if (def.confirm) {
    if (confirm !== def.confirm) {
      const err = new Error(`type "${def.confirm}" to confirm`);
      err.status = 400;
      throw err;
    }
  }

  const id = `${Date.now()}-${actionId}`;
  job = {
    id,
    action: actionId,
    status: 'running',
    startedAt: Date.now(),
    endedAt: null,
    log: '',
    exitCode: null,
  };
  remember(job);

  const env = {
    ...process.env,
    ...(def.env || {}),
    // Prefer repo kubeconfig unless caller already set one.
    KUBECONFIG:
      process.env.KUBECONFIG ||
      process.env.EKS_KUBECONFIG_OUT ||
      path.resolve(EKS_ROOT, '../../kube/k8s-lab.kubeconfig'),
  };

  const child = spawn(def.argv[0], def.argv.slice(1), {
    cwd: path.resolve(EKS_ROOT, '../..'),
    env,
    shell: false,
  });

  const append = (chunk) => {
    if (!job || job.id !== id) return;
    job.log += chunk.toString();
    if (job.log.length > 400_000) job.log = job.log.slice(-350_000);
    remember(job);
  };
  child.stdout.on('data', append);
  child.stderr.on('data', append);
  child.on('error', (e) => {
    if (!job || job.id !== id) return;
    job.log += `\n[spawn error] ${e.message}\n`;
    job.status = 'failed';
    job.exitCode = 1;
    job.endedAt = Date.now();
    remember(job);
  });
  child.on('close', (code) => {
    if (!job || job.id !== id) return;
    job.exitCode = code ?? 1;
    job.status = code === 0 ? 'ok' : 'failed';
    job.endedAt = Date.now();
    remember(job);
  });

  return { id, action: actionId };
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (e) {
        reject(Object.assign(new Error('invalid JSON'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, body) {
  const data = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(data);
}

function contentType(filePath) {
  if (filePath.endsWith('.html')) return 'text/html; charset=utf-8';
  if (filePath.endsWith('.css')) return 'text/css; charset=utf-8';
  if (filePath.endsWith('.js')) return 'text/javascript; charset=utf-8';
  return 'application/octet-stream';
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${HOST}:${PORT}`);

  try {
    if (req.method === 'GET' && url.pathname === '/api/catalog') {
      return sendJson(res, 200, {
        profile: process.env.AWS_PROFILE || null,
        region: process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION || 'ap-south-2',
        actions: catalog(),
      });
    }

    if (req.method === 'GET' && url.pathname === '/api/job') {
      const action = url.searchParams.get('action');
      if (action) {
        return sendJson(res, 200, { job: jobForAction(action) });
      }
      return sendJson(res, 200, {
        job,
        runningAction: job && job.status === 'running' ? job.action : null,
      });
    }

    if (req.method === 'POST' && url.pathname === '/api/run') {
      const body = await readBody(req);
      const result = startJob(String(body.action || ''), body.confirm);
      return sendJson(res, 202, result);
    }

    if (req.method === 'GET' && url.pathname === '/api/file') {
      const action = String(url.searchParams.get('action') || '');
      return sendJson(res, 200, readActionScript(action));
    }

    if (req.method === 'POST' && url.pathname === '/api/open-file') {
      const body = await readBody(req);
      try {
        return sendJson(res, 200, openInEditor(String(body.action || '')));
      } catch (e) {
        return sendJson(res, e.status || 500, {
          error: e.message || String(e),
          path: e.path || null,
          absPath: e.absPath || null,
        });
      }
    }

    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
      const file = path.join(PUBLIC, 'index.html');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(fs.readFileSync(file));
    }

    if (req.method === 'GET' && url.pathname.startsWith('/static/')) {
      const file = path.join(PUBLIC, url.pathname.slice('/static/'.length));
      if (!file.startsWith(PUBLIC) || !fs.existsSync(file)) {
        res.writeHead(404);
        return res.end('not found');
      }
      res.writeHead(200, { 'Content-Type': contentType(file) });
      return res.end(fs.readFileSync(file));
    }

    res.writeHead(404);
    res.end('not found');
  } catch (e) {
    sendJson(res, e.status || 500, { error: e.message || String(e) });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`EKS ops dashboard  http://${HOST}:${PORT}`);
  console.log(`AWS_PROFILE=${process.env.AWS_PROFILE || '(default)'}  scripts=${EKS_ROOT}`);
});

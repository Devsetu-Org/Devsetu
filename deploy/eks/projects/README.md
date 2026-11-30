# Projects shells (share Linux pool)

Projects module Runs use the **same capacity as Linux / Git labs**:

| | |
|---|---|
| Pool | `devlabs.io/pool=linux` |
| Karpenter | `labs-linux-elastic` (from recreate lean NodePools or `eks-linux.sh up`) |
| Image | `devsetu/projects-lab:v0.1` |
| Spike namespace | `dl-projects-spike` |

There is no separate `labs-projects` / `labs-projects-elastic` in the launch path.
`eks-projects.sh` remains for the spike/check helpers and for tearing down any
legacy projects NG/NodePool you may still have from earlier experiments.

```bash
# Capacity (once per cluster — recreate already applies labs-linux-elastic)
./deploy/eks/eks-linux.sh up

# Image
./images/build-all.sh projects-lab

# Spike on the linux pool
./deploy/eks/eks-projects.sh spike
./deploy/eks/eks-projects.sh check
```

Local smoke (no cluster):

```bash
docker build -t devsetu/projects-lab:v0.1 images/projects-lab
./images/projects-lab/smoke-local.sh
```

A projects Run requests **100m / 256Mi** (limit 1 CPU / 768Mi) and schedules next
to Linux/Git boxes on `t4g.medium` linux nodes.

# Learner machine for the Docker module: the Linux-lab box (systemd as PID 1, sudo-capable
# `learner`, user-namespaced pod) plus Docker Engine, BuildKit and Compose. dockerd runs as
# the box's namespaced root; learner containers are cgroups and namespaces inside the box,
# never on the node. See deploy/eks/docker/.
ARG LINUX_LAB_IMAGE=devsetu/linux-lab:v0.3

FROM ${LINUX_LAB_IMAGE}

RUN install -m 0755 -d /etc/apt/keyrings \
  && curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc \
  && chmod a+r /etc/apt/keyrings/docker.asc \
  && echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
    > /etc/apt/sources.list.d/docker.list \
  && apt-get update \
  && apt-get install -y --no-install-recommends \
    docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin \
  && rm -rf /var/lib/apt/lists/*

# Image mirrors: in-cluster Hub cache + lab-images (deploy/eks/docker/registry-mirror.yaml,
# lab-images-registry.yaml). Dockerfile labs install Python deps from pypi-mirror
# (deploy/eks/docker/pypi-mirror.yaml) — not from a baked-in wheelhouse.
# Address pools: the VPC is 172.31.0.0/16 and services 10.100.0.0/16, both of which
# Docker's defaults (172.17-31.x, 192.168.x) could shadow.
# Classic overlay2 store keeps all image data under /var/lib/docker (an emptyDir in the pod).
COPY daemon.json /etc/docker/daemon.json

# Host-shell pip (not docker build): point at the in-cluster package index. Docker builds
# pick this up via python:3.12-slim retagged in lab setup (see ensure_pip_mirror_base).
RUN printf '%s\n' \
      'export PIP_INDEX_URL=http://pypi-mirror.dl-mirror.svc.cluster.local:8080/simple' \
      'export PIP_TRUSTED_HOST=pypi-mirror.dl-mirror.svc.cluster.local' \
      > /etc/profile.d/devlabs-pip-mirror.sh \
    && chmod 644 /etc/profile.d/devlabs-pip-mirror.sh

RUN systemctl enable containerd.service docker.service \
  && usermod -aG docker learner

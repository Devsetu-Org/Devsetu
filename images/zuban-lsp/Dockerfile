# On-demand Python language server for SE code-labs (ZubanLS).
# Lean sidecar: ~150MiB RAM budget; spun only when the learner toggles LSP on.
#
# Zuban is AGPL-3.0 — see NOTICE. Offer source at https://github.com/zubanls/zuban
# (and any modifications we ship in this image).
FROM python:3.12-slim-bookworm

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    HOME=/home/learner \
    PATH=/usr/local/bin:$PATH

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates \
  && rm -rf /var/lib/apt/lists/* \
  && useradd -m -u 1000 -s /bin/bash learner \
  && mkdir -p /home/learner/.local/lib /workspace \
  && chown -R learner:learner /home/learner /workspace

# Install system-wide so Zuban finds stubs whether or not pythonExecutable is set.
RUN pip install --no-cache-dir \
      'zuban==0.11.1' \
      'psycopg2-binary==2.9.10' \
      'types-psycopg2==2.9.21.20251012' \
      'fastapi==0.115.6' \
      'uvicorn[standard]==0.34.0' \
  && zuban --version \
  && python3 -c 'import psycopg2, fastapi, uvicorn; print("deps ok")'

WORKDIR /workspace
COPY --chown=learner:learner NOTICE /NOTICE

USER learner

# Default: sleep so the pod stays up; the backend kubectl-exec's `zuban server`.
CMD ["sleep", "infinity"]

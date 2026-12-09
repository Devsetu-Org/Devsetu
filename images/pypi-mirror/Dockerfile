# Optional pre-baked image (when you can push to a registry the system pool can pull).
# Default deploy uses stock pypiserver + PVC seed via eks-docker.sh seed_pypi_mirror.
FROM pypiserver/pypiserver:v2.3.2
COPY packages/ /data/
CMD ["run", "-p", "8080", "-a", ".", "-P", ".", "--disable-fallback", "/data"]

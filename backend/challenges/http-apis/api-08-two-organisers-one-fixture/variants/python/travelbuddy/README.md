# Add ETags for Concurrent Edits

After rate-limited creates: add ETags so concurrent trip edits and stop-list
polls stay honest. Edit `trips.py` and `stops.py`. `db.etag(version)` formats
the header. See `openapi.yaml` (API Spec tab).

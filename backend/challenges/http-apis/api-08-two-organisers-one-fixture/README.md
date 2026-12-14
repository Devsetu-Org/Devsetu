# Add ETags for Concurrent Edits

Rate limiting is done. Add `ETag` / `If-Match` / `If-None-Match` so stale
saves fail out loud and unchanged stop-list polls return **304**.

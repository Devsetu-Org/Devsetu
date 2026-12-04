# Solution — Two Tabs Editing One Trip

## Writes (lost updates)

Return `ETag` on `GET` / successful `PATCH` for trips and stops. Require `If-Match` on mutating requests (**428** if missing). Compare tags; on mismatch answer **412** `version_mismatch` and leave storage unchanged. On match, apply the write and rotate the tag.

## Reads (cheap polling)

Honour `If-None-Match` on `GET /trips/{id}/stops`. Same tag → **304** empty body. Any stop create/update/delete on that trip bumps the trip collection's ETag so the next poll gets **200**.

## Browser

`Access-Control-Expose-Headers` includes `ETag`. Preflight allows `If-Match` and `If-None-Match`.

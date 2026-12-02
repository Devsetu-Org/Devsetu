# Two Organisers, One Fixture

Last-write-wins wiped a venue change. Add optimistic concurrency with `ETag` / `If-Match`.

## Rules

- GET and successful PATCH return `ETag`
- PATCH without `If-Match` → **428**
- Stale `If-Match` → **412** (no write)
- Matching tag → apply patch, rotate ETag

Match: `m_seed`. Edit, then **Submit**.

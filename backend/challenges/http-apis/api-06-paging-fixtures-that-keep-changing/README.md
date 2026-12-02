# Paging Fixtures That Keep Changing

Offset pages (`?page=`) drift when organisers insert matches. Switch list to cursor pagination.

## Contract

`GET /leagues/{id}/matches?limit=&cursor=` → `{ "items": [...], "next_cursor": "..." }`

Sort by `scheduled_at`, then `id`. Invalid cursor → 400/422 problem+json.

Edit, then **Submit**.

# Keep Place Paging Stable When Places Change

Same Chapter 1 layout, plus `places.py`. Offset `?page=` / `?limit=` from
the previous lab already works on a quiet catalog.

Replace it with cursor paging so **Next** stays stable when places are
created or deleted mid-walk. Wire format: `next_cursor` /
`?cursor=` is `{created_at}|{id}` — split on the first `|`. See
`openapi.yaml` (API Spec tab).

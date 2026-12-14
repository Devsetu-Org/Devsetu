# Solution — Keep Place Paging Stable When Places Change

Replace offset `?page=` paging with a cursor bookmark on
`GET /cities/{city_id}/places`. Do **not** keep `page` in the response.

## Why a cursor

`page=2` means “skip 20 rows.” A create or delete above the window moves
those rows, so later pages duplicate or skip. A cursor means “continue
after *this* place,” not “skip *N* again.”

`db.list_places` is already newest first. Encode `next_cursor` as
`{created_at}|{id}` of the last place on the page. On the next request,
read `?cursor=`, split on the first `|`, and keep only places after that
sort key. Clients treat the string as opaque; the server owns the format.
That is **not** a filter; there is no filter in this lab.

## What to change

```python
try:
    limit = int(request.query_params.get("limit", "20"))
except ValueError:
    return _err(422, "bad_limit", "bad limit")
if limit > 100:
    return _err(422, "limit_too_large", "limit too large")
if limit < 1:
    return _err(422, "bad_limit", "bad limit")

cur = request.query_params.get("cursor")
if cur:
    try:
        last_ts, last_id = cur.split("|", 1)
    except ValueError:
        return _err(400, "cursor_invalid", "bad cursor")
    # Keep only places after that bookmark in newest-first order.
    items = [
        p
        for p in items
        if (p.get("created_at") or "", p["id"]) < (last_ts, last_id)
    ]

page = items[:limit]
out: dict = {"items": page}
if len(items) > limit:
    last = page[-1]
    out["next_cursor"] = f"{last['created_at']}|{last['id']}"
return out
```

Omit `next_cursor` on the last page. Full file: `travelbuddy/places.py`.

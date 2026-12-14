# Solution — Page the Place Catalog

Implement offset paging in `places.py` on `GET /cities/{city_id}/places`.

```python
try:
    page = int(request.query_params.get("page", "1"))
    limit = int(request.query_params.get("limit", "20"))
except ValueError:
    return _err(422, "bad_query", "bad page/limit")
if page < 1:
    return _err(422, "bad_page", "page must be >= 1")
if limit > 100:
    return _err(422, "limit_too_large", "limit too large")
if limit < 1:
    return _err(422, "bad_limit", "bad limit")

start = (page - 1) * limit
slice_ = items[start : start + limit]
return {"items": slice_, "page": page, "limit": limit}
```

`db.list_places` is already newest first. Echo `page` and `limit` in the
body. Full file: `travelbuddy/places.py`.

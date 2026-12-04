# Solution — Build the Trips API

Wire helpers from `db.py` into `trips.py`.

```python
import db

@router.post("/trips")
async def post_trips(request: Request):
    try:
        body = await request.json()
    except Exception:
        return JSONResponse({"error": "bad_json"}, status_code=400)
    try:
        row = db.create_trip(body.get("name", ""))
    except ValueError as e:
        code = 422 if str(e) == "empty_name" else 409
        return JSONResponse({"error": str(e)}, status_code=code)
    return JSONResponse(row, status_code=201, headers={"Location": f"/trips/{row['id']}"})
```

Same pattern for list, get, patch, and delete. Delete returns `Response(status_code=204)`.

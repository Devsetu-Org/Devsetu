# Solution — Build the Trips API

The full reference is in `travelbuddy/trips.py` below. Every route calls a helper in `db.py` and turns the helper's result or error into the status code from the API Spec.

| Route | Success | Errors |
| --- | --- | --- |
| `GET /trips` | **200** `{"items": [...]}` | — |
| `POST /trips` | **201** new trip | **400** bad JSON · **422** empty name · **409** duplicate |
| `GET /trips/{trip_id}` | **200** trip | **404** missing |
| `PATCH /trips/{trip_id}` | **200** renamed trip | **404** missing · **422** empty name · **409** duplicate |
| `DELETE /trips/{trip_id}` | **204** empty body | **404** missing |

Three things that commonly break this lab:

```python
# Return the dict itself — {row} is a Python set and crashes with 500.
return JSONResponse(row, status_code=201)

# Catch KeyError for a missing trip (str(KeyError(...)) includes quotes).
except KeyError:
    return JSONResponse({"error": "trip_not_found"}, status_code=404)

# A 204 has no body.
return Response(status_code=204)
```

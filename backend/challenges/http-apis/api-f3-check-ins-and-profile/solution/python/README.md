# Solution — Add Stops and Profile

The full reference is in `travelbuddy/stops.py` and `travelbuddy/profile.py` below.
Trips already work — leave `trips.py` alone.

| Route | Success | Errors |
| --- | --- | --- |
| `GET /trips/{trip_id}/stops` | **200** `{"items": [...]}` | **404** missing trip |
| `POST /trips/{trip_id}/stops` | **201** new stop | **404** · **409** duplicate date · **422** empty date/place |
| `DELETE /stops/{stop_id}` | **204** empty body | **404** missing stop |
| `GET /profile` | **200** profile | — |
| `PATCH /profile` | **200** profile | **400** bad JSON · **422** empty display name |

Same rules as the trips lab:

```python
# Return the dict itself — {row} is a Python set and crashes with 500.
return JSONResponse(row, status_code=201)

# Catch KeyError for a missing trip or stop.
except KeyError:
    return JSONResponse({"error": "trip_not_found"}, status_code=404)

# A 204 has no body.
return Response(status_code=204)
```

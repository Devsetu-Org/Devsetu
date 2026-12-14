# Trips API

You are growing TravelBuddy for yourself. Use the **API Spec** tab for the
trips contract (five trip operations only). Stops and profile come later.

Wire `trips.py` to the helpers in `db.py`. Seed trips: `trip_goa`, `trip_himalaya`.

| Method | Path | Success | Errors |
| --- | --- | --- | --- |
| `GET` | `/trips` | **200** `{"items": [...]}` | |
| `POST` | `/trips` | **201** + trip JSON (`id`, `name`) | **400** · **422** empty name · **409** duplicate |
| `GET` | `/trips/{id}` | **200** | **404** |
| `PATCH` | `/trips/{id}` | **200** (`name`) | **404** · **422** · **409** |
| `DELETE` | `/trips/{id}` | **204** | **404** |

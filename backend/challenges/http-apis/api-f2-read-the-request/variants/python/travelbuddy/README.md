# Trips API

`openapi.yaml` is the **full** team-agreed contract (trips + stops + profile),
planted after your short draft lab. Implement the **trip** operations only.

Wire `trips.py` to the helpers in `db.py`. Seed trips: `trip_goa`, `trip_himalaya`.

| Method | Path | Success | Errors |
| --- | --- | --- | --- |
| `GET` | `/trips` | **200** `{"items": [...]}` | |
| `POST` | `/trips` | **201** + `Location` + trip JSON | **400** · **422** empty name · **409** duplicate |
| `GET` | `/trips/{id}` | **200** | **404** |
| `PATCH` | `/trips/{id}` | **200** (`name`) | **404** · **422** · **409** |
| `DELETE` | `/trips/{id}` | **204** | **404** |

# Stops and profile — route table

Trips already work (`trips.py`). Add **stops** and a small **profile**.
Helpers are ready in `db.py`.

One stop per trip per date. Body: `{"date": "YYYY-MM-DD", "place": "..."}`.
Profile body: `{"display_name": "..."}`.

## Contract (new in this lab)

| Method | Path | Success | Errors |
| --- | --- | --- | --- |
| `GET` | `/trips/{id}/stops` | **200** `{"items": [...]}` | **404** |
| `POST` | `/trips/{id}/stops` | **201** + `Location: /stops/{id}` | **404** · **422** · **409** duplicate date |
| `DELETE` | `/stops/{id}` | **204** | **404** |
| `GET` | `/profile` | **200** `{"display_name": "..."}` | |
| `PATCH` | `/profile` | **200** profile JSON | **400** · **422** empty display name |

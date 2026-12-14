# Stops and profile

Next slice of the TravelBuddy you are building. Use the **API Spec** tab for
the stops and profile contract. Trip routes are planted in this starter
(`trips.py`) — leave them alone.

Wire `stops.py` and `profile.py` to the helpers in `db.py`.
One stop per trip per date. Profile is a single resource with `display_name`.

| Method | Path | Success | Errors |
| --- | --- | --- | --- |
| `GET` | `/trips/{id}/stops` | **200** `{"items": [...]}` | **404** |
| `POST` | `/trips/{id}/stops` | **201** + stop JSON | **404** · **422** · **409** duplicate date |
| `DELETE` | `/stops/{id}` | **204** | **404** |
| `GET` | `/profile` | **200** `{"display_name": "..."}` | |
| `PATCH` | `/profile` | **200** profile JSON | **400** · **422** empty display name |

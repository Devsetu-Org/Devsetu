# Page the Place Catalog

Same layout as Chapter 1: `main.py` wires `trips.py`, `stops.py`,
`places.py`, and `profile.py`; data lives in `db.py`.

Trips, stops, and profile already work. Implement offset paging on
`GET /cities/{city_id}/places` in `places.py` (`page` + `limit`,
newest first, limit cap). See `openapi.yaml` (API Spec tab).

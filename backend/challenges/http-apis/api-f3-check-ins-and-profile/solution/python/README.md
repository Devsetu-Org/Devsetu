# Solution — Add Stops and Profile

Wire `db.create_stop` / `list_stops` / `delete_stop` in `stops.py`, and profile helpers in `profile.py`.

Create stop answers **201** with `Location: /stops/{id}`. Duplicate date → **409**. Empty date/place → **422**. Missing trip → **404**.

Profile patch with empty `display_name` → **422**.

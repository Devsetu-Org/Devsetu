# Solution — Update the Other Tab Without Refresh

`GET /trips/{trip_id}/stream` is an SSE subscription (`stream.py`).

After a successful stop **create** or **update**, call `stream.publish_stop(row)` so every subscriber on that trip receives a `data:` JSON event with the stop id and snapshot fields (`place`, `visited`, …).

Unknown trip → **404**. Do not require polling for the other tab to update.

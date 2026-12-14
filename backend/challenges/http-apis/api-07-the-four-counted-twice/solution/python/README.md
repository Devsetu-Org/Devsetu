# Solution — Make Stop Writes Safe to Retry

Edit `travelbuddy/stops.py`. Helpers for create replay live in `db.py`
(`idem_begin` / `idem_finish` / `idem_get`).

## Create — `POST /trips/{trip_id}/stops`

Require `Idempotency-Key`. On first success, store status + body + `Location`
with `idem_finish`. On the same key again, `idem_get` and replay that **201**
— do not call `create_stop` again. Missing key → **400**
`idempotency_key_required`.

## Mark visited — `PATCH /stops/{stop_id}`

Accept `{"visited": true}` or `{"visited": false}`. Reject `toggle_visited`
with **422**.

## Delete — `DELETE /stops/{stop_id}`

Catch `KeyError` when the stop is already gone and return **404** JSON —
never raise into a **500**.

# Solution — Stop Flaky Retries From Doubling Stops

## Create

Require `Idempotency-Key` on `POST /trips/{id}/stops`. On first success, store status + body (and `Location`) for that key scoped to the trip. Replay on the same key + body. Same key, different body → **409** `idempotency_key_reused`. Missing key → **400** `idempotency_key_required`. Hold a short in-progress lock so two concurrent identical creates produce one row.

## Mark visited

Change the frontend contract to `PATCH /stops/{id}` with `{"visited": true}` or `{"visited": false}`. Reject `toggle_visited` with **422**. Retries then leave the stop visited.

## Delete

Second `DELETE` when the stop is already gone → **404** Problem Details, not a crash.

Allow `Idempotency-Key` on CORS preflight from the app origin.

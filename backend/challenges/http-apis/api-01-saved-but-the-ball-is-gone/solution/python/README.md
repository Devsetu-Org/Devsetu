# Solution — Find Why Saved Stops Disappear

Five independent faults are planted. Fix each one; do not invent new routes.

1. **False Save on create stop.** `POST /trips/{id}/stops` must not answer **2xx** when the store write fails. Propagate the error as **5xx** with a JSON body — never `{"saved": true}` on failure. Success stays **201**.
2. **Crash on long date.** Oversized date strings should be **422** with JSON, not a plain-text Internal Server Error.
3. **Missing Location.** `POST /trips` → **201** and `Location: /trips/{id}` that resolves to the new trip.
4. **Wrong Content-Type.** Reject non-JSON write bodies with **415**.
5. **Off-contract create.** Delete or hard-disable `POST /stops` (trip id in the body). Creates go through `POST /trips/{id}/stops` only.

Re-run the simulator until what it prints matches the store.

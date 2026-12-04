# Solution — Charge Each Booking Only Once

Require `Idempotency-Key`. On first success, persist payment + key + response. Replay on same key+body. Conflict on same key+different body. Missing key → **400**.

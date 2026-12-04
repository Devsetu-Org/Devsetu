# Solution — Keep the Trip Notes Call Fast

In `travelbuddy/`, call `notes/` with a short deadline (~300–500ms). On timeout return **503**/**504**. Retry `UNAVAILABLE` / deadline a few times with backoff. Never retry `NOT_FOUND`.

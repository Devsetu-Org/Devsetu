# Solution — Headers (Python)

In `match-service/main.py`:

- On create, call `_send_json(201, match, {"Location": f"/matches/{match_id}"})`.
- Replace `_send_html_error` with JSON errors (`application/json`).
- On GET, if `Accept` is present and does not include `application/json` or `*/*`, return **406**.
- On POST, if `Content-Type` is not `application/json`, return **415**.

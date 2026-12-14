# Make the API Tell the Truth

Two planted lies in `trips.py` / `stops.py`:

1. Creates must tell the truth (status matches the store; success → **201** + `Location`).
2. Non-JSON bodies → **415**.

See the brief. **Submit** probes both.

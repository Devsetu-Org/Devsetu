# Errors a Scorer Can Act On

Opaque `{"error":"bad"}` responses are not actionable. Return RFC 9457 Problem Details with a stable `code`.

## Layout

- `scoring-service/` — `POST /matches/{id}/balls`
- `m_local_t20` — live, over already complete (6 legal balls)
- `m_finished` — innings finished

Edit, then **Submit**.

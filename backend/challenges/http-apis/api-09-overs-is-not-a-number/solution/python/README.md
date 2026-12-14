# Solution — Ship v2 Without Breaking Old Tabs

Mount the same stop/trip handlers under `/v1` and `/v2` (and keep unversioned as a deprecated alias of v1).

- **v1 / unversioned:** project `when`; send `Deprecation`, `Sunset`, `Link`. Parse with `when.parse_when`.
- **v2:** project `date_at` only. No deprecation headers.
- One store row: v1 write fills `date_at`; v2 write can surface as `when` on v1 reads.
- Keep cursor paging, Idempotency-Key, and ETags on both versions. `/v3` stays **404**.

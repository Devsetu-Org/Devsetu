# Let the Database Say No

Two ball **14.3**s landed in one innings because Postgres never refused the second insert.

Add `migrations/0002_constraints.up.sql` (runs 0–6, wickets ≤ 10, unique legal slot). Map Postgres unique_violation (`23505`) in the repo so `POST /innings/{id}/balls` returns **409** on collision and **201** on a clean legal ball.

Then **Submit**.

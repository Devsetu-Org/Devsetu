# Solution — Problem Details

Use one helper that returns `application/problem+json` with `type`, `title`, `status`, `detail`, and `code`.

Route application errors through it (`name_empty`, `trip_not_found`, `empty_date`, …). Override FastAPI validation, 404, and 405 handlers to the same shape. Keep the HTTP status line equal to the `status` field.

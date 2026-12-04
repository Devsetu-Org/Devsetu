# Solution — Open TravelBuddy to the Browser

## CORS

Allow only `http://localhost:5173`, with credentials. Handle OPTIONS preflight for the methods and headers the frontend sends. Deny other origins. Never combine `*` with `Access-Control-Allow-Credentials: true`.

## Problem Details

Every error response:

- `Content-Type: application/problem+json`
- Body fields: `type`, `title`, `status`, `detail`, `code`
- Stable codes such as `name_empty`, `trip_not_found`, `empty_date`, `duplicate_date`

Route domain errors through one helper. Override framework validation / 404 / 405 handlers so they use the same shape. Include CORS headers on those error responses.

# Solution — Design the TravelBuddy API Contract

Fill `travelbuddy/openapi.yaml` with OpenAPI 3.1 covering:

- `GET/POST /trips`, `GET/PATCH/DELETE /trips/{trip_id}`
- `GET/POST /trips/{trip_id}/stops`, `DELETE /stops/{stop_id}`
- `GET/PATCH /profile`

Inline request and response JSON under each operation. Document status codes
(including 400/404/405/409/422) and `Location` on creates. Skip `components`.

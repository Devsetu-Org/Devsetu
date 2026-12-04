# Fix the Trip Timeline

Replace offset paging on `GET /trips/{id}/stops` with opaque cursors, working `visited` / `date_before` filters, and a limit cap.
Clients: `travelbuddy/clients/timeline_view.py`, `seed_importer.py`. Store is in-memory.

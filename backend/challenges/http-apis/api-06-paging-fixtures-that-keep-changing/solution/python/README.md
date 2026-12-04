# Solution — Fix the Trip Timeline

Replace `?page=` offset paging with cursor paging on `GET /trips/{id}/stops`.

- Sort stably (for example `created_at`, then `id`).
- Encode the last item's sort key as an opaque `next_cursor`. Omit it on the last page.
- Apply `visited` and `date_before` before slicing. Bake the active filters into the cursor (or reject a cursor reused with different filters as **400** `cursor_filter_mismatch`).
- Default `limit` (for example 20) and cap it (for example 100). Above the cap → **422** `limit_too_large`. Garbage cursor → **400** `cursor_invalid`.

Offset-only solutions fail when `seed_importer` inserts during a scroll. Problem Details error shape carries over from Chapter 1.

# Update the Other Tab Without Refresh

Chapter 1 tree with paging, retries, and ETags already working. Open the
**API Spec** tab for `GET /trips/{trip_id}/stream`.

Wire `stream.publish_stop` from stop create/update so the other tab hears changes.

# Solution — Resume the Stream After a Drop

Send periodic heartbeats. Give every event a stable id. On reconnect with the last id, resume forward only — no duplicates of already-seen events. Too-old / unknown id → defined recovery (snapshot or ask for a full refetch).

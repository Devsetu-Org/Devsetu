# Model 22 Yards

`yards` exists. This lab is the first real product schema for Yards Core.

Open `match-service/migrations/0001_init.up.sql` (and the matching `.down.sql`). Create `leagues`, `teams`, `players`, `squads`, `squad_players`, `matches`, `innings`, and `balls` with league tenancy and foreign keys. A player must be able to sit in more than one seasonal squad.

Then **Submit** — the runner migrates, starts the service, inserts a fixture graph, and rejects orphan balls.

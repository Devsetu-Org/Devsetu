CREATE TABLE leagues (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL
);
CREATE TABLE teams (
  id TEXT PRIMARY KEY,
  league_id TEXT NOT NULL REFERENCES leagues(id),
  name TEXT NOT NULL
);
CREATE TABLE players (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL
);
CREATE TABLE squads (
  id TEXT PRIMARY KEY,
  league_id TEXT NOT NULL REFERENCES leagues(id),
  team_id TEXT NOT NULL REFERENCES teams(id),
  season TEXT NOT NULL
);
CREATE TABLE squad_players (
  squad_id TEXT NOT NULL REFERENCES squads(id),
  player_id TEXT NOT NULL REFERENCES players(id),
  PRIMARY KEY (squad_id, player_id)
);
CREATE TABLE matches (
  id TEXT PRIMARY KEY,
  league_id TEXT NOT NULL REFERENCES leagues(id),
  home_team_id TEXT NOT NULL REFERENCES teams(id),
  away_team_id TEXT NOT NULL REFERENCES teams(id),
  status TEXT NOT NULL DEFAULT 'scheduled'
);
CREATE TABLE innings (
  id TEXT PRIMARY KEY,
  match_id TEXT NOT NULL REFERENCES matches(id),
  batting_team_id TEXT NOT NULL REFERENCES teams(id),
  total_runs INT NOT NULL DEFAULT 0,
  wickets INT NOT NULL DEFAULT 0
);
CREATE TABLE balls (
  id TEXT PRIMARY KEY,
  innings_id TEXT NOT NULL REFERENCES innings(id),
  over_num INT NOT NULL,
  ball_num INT NOT NULL,
  runs INT NOT NULL,
  is_wicket BOOLEAN NOT NULL DEFAULT FALSE,
  is_legal BOOLEAN NOT NULL DEFAULT TRUE
);

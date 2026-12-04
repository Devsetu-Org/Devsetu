ALTER TABLE balls DROP CONSTRAINT IF EXISTS balls_runs_range;
ALTER TABLE balls ADD CONSTRAINT balls_runs_range CHECK (runs >= 0 AND runs <= 6);
ALTER TABLE innings DROP CONSTRAINT IF EXISTS innings_wickets_max;
ALTER TABLE innings ADD CONSTRAINT innings_wickets_max CHECK (wickets >= 0 AND wickets <= 10);
CREATE UNIQUE INDEX IF NOT EXISTS balls_legal_slot
  ON balls (innings_id, over_num, ball_num)
  WHERE is_legal;

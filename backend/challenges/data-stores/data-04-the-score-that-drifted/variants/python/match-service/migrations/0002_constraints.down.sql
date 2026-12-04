DROP INDEX IF EXISTS balls_legal_slot;
ALTER TABLE innings DROP CONSTRAINT IF EXISTS innings_wickets_max;
ALTER TABLE balls DROP CONSTRAINT IF EXISTS balls_runs_range;

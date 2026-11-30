-- Runs played by synthetic testers (apps/web/src/testers) are kept apart from real people,
-- so they can be used to test the system and the game without ever counting as evidence.
ALTER TABLE runs DROP CONSTRAINT runs_source_check;
ALTER TABLE runs ADD CONSTRAINT runs_source_check CHECK (source IN ('player', 'playtest', 'synthetic'));

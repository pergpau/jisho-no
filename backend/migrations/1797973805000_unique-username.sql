-- Up Migration
-- Fails if two users already share a username. Check before deploying:
--   SELECT lower(brukernavn), COUNT(*) FROM brukere GROUP BY 1 HAVING COUNT(*) > 1;
CREATE UNIQUE INDEX brukere_brukernavn_idx ON brukere (lower(brukernavn));

-- Down Migration
DROP INDEX IF EXISTS brukere_brukernavn_idx;

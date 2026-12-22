-- Up Migration

ALTER TABLE brukere
    ALTER COLUMN opp_kommentar_eget DROP DEFAULT,
    ALTER COLUMN opp_kommentar_eget TYPE boolean USING (opp_kommentar_eget = 1),
    ALTER COLUMN opp_kommentar_eget SET DEFAULT true,
    ALTER COLUMN opp_svar DROP DEFAULT,
    ALTER COLUMN opp_svar TYPE boolean USING (opp_svar = 1),
    ALTER COLUMN opp_svar SET DEFAULT true;

-- Down Migration

ALTER TABLE brukere
    ALTER COLUMN opp_kommentar_eget DROP DEFAULT,
    ALTER COLUMN opp_kommentar_eget TYPE smallint USING (opp_kommentar_eget::int),
    ALTER COLUMN opp_kommentar_eget SET DEFAULT 1,
    ALTER COLUMN opp_svar DROP DEFAULT,
    ALTER COLUMN opp_svar TYPE smallint USING (opp_svar::int),
    ALTER COLUMN opp_svar SET DEFAULT 1;

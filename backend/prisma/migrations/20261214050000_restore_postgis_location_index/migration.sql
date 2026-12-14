CREATE INDEX IF NOT EXISTS "Location_geography_idx"
ON "Location"
USING GIST ("geography");

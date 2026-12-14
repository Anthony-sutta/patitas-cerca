CREATE EXTENSION IF NOT EXISTS postgis;

ALTER TABLE "Location"
ADD COLUMN "geography" geography(Point, 4326);

UPDATE "Location"
SET "geography" = ST_SetSRID(ST_MakePoint("longitude", "latitude"), 4326)::geography;

CREATE INDEX "Location_geography_idx"
ON "Location"
USING GIST ("geography");

CREATE FUNCTION sync_location_geography() RETURNS trigger AS $$
BEGIN
  NEW."geography" := ST_SetSRID(ST_MakePoint(NEW."longitude", NEW."latitude"), 4326)::geography;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "Location_sync_geography"
BEFORE INSERT OR UPDATE OF "latitude", "longitude" ON "Location"
FOR EACH ROW EXECUTE FUNCTION sync_location_geography();

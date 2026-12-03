ALTER TABLE enderecosescolas ADD COLUMN IF NOT EXISTS uuid varchar(36);
UPDATE enderecosescolas SET uuid = gen_random_uuid()::text WHERE uuid IS NULL;
ALTER TABLE enderecosescolas ALTER COLUMN uuid SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_enderecosescolas_uuid ON enderecosescolas(uuid);

ALTER TABLE enderecosescolas ADD COLUMN IF NOT EXISTS escola_uuid varchar(36);
ALTER TABLE enderecosescolas ADD COLUMN IF NOT EXISTS sync_origem varchar(20);
ALTER TABLE enderecosescolas ADD COLUMN IF NOT EXISTS kafka_partition integer;
ALTER TABLE enderecosescolas ADD COLUMN IF NOT EXISTS kafka_offset bigint;
ALTER TABLE enderecosescolas ADD COLUMN IF NOT EXISTS kafka_timestamp timestamp;

UPDATE enderecosescolas e
SET escola_uuid = s.uuid
FROM escolas s
WHERE s.id = e.escolaid;

CREATE OR REPLACE FUNCTION fn_endereco_resolver_escola() RETURNS trigger AS $$
BEGIN
  IF NEW.escola_uuid IS NOT NULL THEN
    SELECT id INTO NEW.escolaid
    FROM escolas
    WHERE uuid = NEW.escola_uuid;

    IF NEW.escolaid IS NULL THEN
      RAISE EXCEPTION 'Escola % ainda não existe no PostgreSQL', NEW.escola_uuid;
    END IF;
  ELSIF NEW.escolaid IS NOT NULL THEN
    SELECT uuid INTO NEW.escola_uuid
    FROM escolas
    WHERE id = NEW.escolaid;
  END IF;
  RETURN NEW;
END
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_endereco_resolver_escola ON enderecosescolas;
CREATE TRIGGER trg_endereco_resolver_escola
  BEFORE INSERT OR UPDATE ON enderecosescolas
  FOR EACH ROW EXECUTE FUNCTION fn_endereco_resolver_escola();

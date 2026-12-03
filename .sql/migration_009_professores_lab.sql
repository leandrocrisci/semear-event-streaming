-- Prepara professores para o fluxo Memória -> Kafka -> PostgreSQL.
ALTER TABLE professores
    ADD COLUMN IF NOT EXISTS uuid VARCHAR(36),
    ADD COLUMN IF NOT EXISTS sync_origem VARCHAR(20),
    ADD COLUMN IF NOT EXISTS kafka_partition INTEGER,
    ADD COLUMN IF NOT EXISTS kafka_offset BIGINT,
    ADD COLUMN IF NOT EXISTS kafka_timestamp TIMESTAMP,
    ADD COLUMN IF NOT EXISTS pg_gravado_em TIMESTAMP DEFAULT now();

UPDATE professores
SET uuid = gen_random_uuid()::text
WHERE uuid IS NULL;

ALTER TABLE professores ALTER COLUMN uuid SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_professores_uuid ON professores (uuid);

CREATE OR REPLACE FUNCTION fn_professor_gravado_em() RETURNS trigger AS $$
BEGIN
  NEW.pg_gravado_em := now();
  RETURN NEW;
END
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_professor_gravado_em ON professores;
CREATE TRIGGER trg_professor_gravado_em
  BEFORE INSERT OR UPDATE ON professores
  FOR EACH ROW EXECUTE FUNCTION fn_professor_gravado_em();

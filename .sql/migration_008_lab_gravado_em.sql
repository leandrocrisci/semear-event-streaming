ALTER TABLE escolas ADD COLUMN IF NOT EXISTS pg_gravado_em timestamp;
ALTER TABLE enderecosescolas ADD COLUMN IF NOT EXISTS pg_gravado_em timestamp;

CREATE OR REPLACE FUNCTION fn_lab_gravado_em() RETURNS trigger AS $$
BEGIN
  NEW.pg_gravado_em := now();
  RETURN NEW;
END
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_escolas_gravado_em ON escolas;
CREATE TRIGGER trg_escolas_gravado_em
  BEFORE INSERT OR UPDATE ON escolas
  FOR EACH ROW EXECUTE FUNCTION fn_lab_gravado_em();

DROP TRIGGER IF EXISTS trg_enderecos_gravado_em ON enderecosescolas;
CREATE TRIGGER trg_enderecos_gravado_em
  BEFORE INSERT OR UPDATE ON enderecosescolas
  FOR EACH ROW EXECUTE FUNCTION fn_lab_gravado_em();

ALTER TABLE escolas ADD COLUMN IF NOT EXISTS uuid varchar(36);
UPDATE escolas SET uuid = gen_random_uuid()::text WHERE uuid IS NULL;
ALTER TABLE escolas ALTER COLUMN uuid SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_escolas_uuid ON escolas(uuid);

ALTER TABLE escolas ADD COLUMN IF NOT EXISTS sync_origem varchar(20);
ALTER TABLE escolas ADD COLUMN IF NOT EXISTS kafka_partition integer;
ALTER TABLE escolas ADD COLUMN IF NOT EXISTS kafka_offset bigint;
ALTER TABLE escolas ADD COLUMN IF NOT EXISTS kafka_timestamp timestamp;

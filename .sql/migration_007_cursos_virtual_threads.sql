ALTER TABLE cursos ADD COLUMN IF NOT EXISTS uuid varchar(36);
UPDATE cursos SET uuid = gen_random_uuid()::text WHERE uuid IS NULL;
ALTER TABLE cursos ALTER COLUMN uuid SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_cursos_uuid ON cursos(uuid);

ALTER TABLE cursos ADD COLUMN IF NOT EXISTS sync_origem varchar(30);
ALTER TABLE cursos ADD COLUMN IF NOT EXISTS kafka_partition integer;
ALTER TABLE cursos ADD COLUMN IF NOT EXISTS kafka_offset bigint;
ALTER TABLE cursos ADD COLUMN IF NOT EXISTS kafka_timestamp timestamp;

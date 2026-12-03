-- Banco semeardb (PostgreSQL no Docker). Só precisa rodar se o spring.jpa.hibernate.ddl-auto não criar a tabela.
CREATE TABLE IF NOT EXISTS schemas_importados (
    id              BIGSERIAL PRIMARY KEY,
    nome            VARCHAR(100)  NOT NULL UNIQUE,
    endpoint        VARCHAR(500)  NOT NULL,
    subject         VARCHAR(200)  NOT NULL,
    topico          VARCHAR(200)  NOT NULL,
    schema_tipo     VARCHAR(20)   NOT NULL DEFAULT 'AVRO',
    schema_avro     TEXT          NOT NULL,
    json_amostra    TEXT,
    avisos          TEXT,
    status          VARCHAR(20)   NOT NULL DEFAULT 'IMPORTADO',
    id_registry     INTEGER,
    versao_registry INTEGER,
    mensagem        VARCHAR(1000),
    criado_em       TIMESTAMP     NOT NULL,
    atualizado_em   TIMESTAMP     NOT NULL,
    registrado_em   TIMESTAMP
);

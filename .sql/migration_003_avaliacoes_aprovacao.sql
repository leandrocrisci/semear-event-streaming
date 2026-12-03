-- Migração aditiva da tarefa 003. Executar uma vez no banco existente.
-- Não elimina nem reescreve notas, comentários, datas ou vínculos existentes.
BEGIN;

ALTER TABLE avaliacoesqualidade
    ADD COLUMN IF NOT EXISTS status VARCHAR(16);
ALTER TABLE avaliacoescursos
    ADD COLUMN IF NOT EXISTS status VARCHAR(16);

-- Dados anteriores já eram publicados; mantenha-os nos indicadores históricos.
UPDATE avaliacoesqualidade SET status = 'APROVADA' WHERE status IS NULL;
UPDATE avaliacoescursos SET status = 'APROVADA' WHERE status IS NULL;
ALTER TABLE avaliacoesqualidade ALTER COLUMN status SET DEFAULT 'PENDENTE';
ALTER TABLE avaliacoescursos ALTER COLUMN status SET DEFAULT 'PENDENTE';
ALTER TABLE avaliacoesqualidade ALTER COLUMN status SET NOT NULL;
ALTER TABLE avaliacoescursos ALTER COLUMN status SET NOT NULL;

ALTER TABLE avaliacoesqualidade
    ADD COLUMN IF NOT EXISTS criado_por_professor_id BIGINT REFERENCES professores(id),
    ADD COLUMN IF NOT EXISTS decidido_por_professor_id BIGINT REFERENCES professores(id),
    ADD COLUMN IF NOT EXISTS justificativa_decisao VARCHAR(1000),
    ADD COLUMN IF NOT EXISTS data_decisao TIMESTAMP WITH TIME ZONE,
    ADD COLUMN IF NOT EXISTS inclusao_acessibilidade SMALLINT,
    ADD COLUMN IF NOT EXISTS seguranca_bem_estar SMALLINT,
    ADD COLUMN IF NOT EXISTS infraestrutura_recursos SMALLINT,
    ADD COLUMN IF NOT EXISTS ensino_aprendizagem SMALLINT,
    ADD COLUMN IF NOT EXISTS participacao_gestao SMALLINT;

ALTER TABLE avaliacoescursos
    ADD COLUMN IF NOT EXISTS criado_por_professor_id BIGINT REFERENCES professores(id),
    ADD COLUMN IF NOT EXISTS decidido_por_professor_id BIGINT REFERENCES professores(id),
    ADD COLUMN IF NOT EXISTS justificativa_decisao VARCHAR(1000),
    ADD COLUMN IF NOT EXISTS data_decisao TIMESTAMP WITH TIME ZONE,
    ADD COLUMN IF NOT EXISTS relevancia_conteudo DOUBLE PRECISION,
    ADD COLUMN IF NOT EXISTS didatica_apoio_docente DOUBLE PRECISION,
    ADD COLUMN IF NOT EXISTS materiais_acessibilidade DOUBLE PRECISION,
    ADD COLUMN IF NOT EXISTS avaliacao_feedback DOUBLE PRECISION,
    ADD COLUMN IF NOT EXISTS aplicacao_pratica DOUBLE PRECISION;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ck_avaliacoesqualidade_status') THEN
        ALTER TABLE avaliacoesqualidade ADD CONSTRAINT ck_avaliacoesqualidade_status
            CHECK (status IN ('PENDENTE', 'APROVADA', 'DEVOLVIDA'));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ck_avaliacoescursos_status') THEN
        ALTER TABLE avaliacoescursos ADD CONSTRAINT ck_avaliacoescursos_status
            CHECK (status IN ('PENDENTE', 'APROVADA', 'DEVOLVIDA'));
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ck_avaliacoesqualidade_criterios') THEN
        ALTER TABLE avaliacoesqualidade ADD CONSTRAINT ck_avaliacoesqualidade_criterios CHECK (
            (inclusao_acessibilidade IS NULL OR inclusao_acessibilidade BETWEEN 1 AND 5) AND
            (seguranca_bem_estar IS NULL OR seguranca_bem_estar BETWEEN 1 AND 5) AND
            (infraestrutura_recursos IS NULL OR infraestrutura_recursos BETWEEN 1 AND 5) AND
            (ensino_aprendizagem IS NULL OR ensino_aprendizagem BETWEEN 1 AND 5) AND
            (participacao_gestao IS NULL OR participacao_gestao BETWEEN 1 AND 5)
        );
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ck_avaliacoescursos_criterios') THEN
        ALTER TABLE avaliacoescursos ADD CONSTRAINT ck_avaliacoescursos_criterios CHECK (
            (relevancia_conteudo IS NULL OR relevancia_conteudo BETWEEN 0 AND 10) AND
            (didatica_apoio_docente IS NULL OR didatica_apoio_docente BETWEEN 0 AND 10) AND
            (materiais_acessibilidade IS NULL OR materiais_acessibilidade BETWEEN 0 AND 10) AND
            (avaliacao_feedback IS NULL OR avaliacao_feedback BETWEEN 0 AND 10) AND
            (aplicacao_pratica IS NULL OR aplicacao_pratica BETWEEN 0 AND 10)
        );
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_avaliacoesqualidade_status_escola
    ON avaliacoesqualidade(status, escola_id);
CREATE INDEX IF NOT EXISTS idx_avaliacoescursos_status_curso
    ON avaliacoescursos(status, curso_id);

COMMIT;

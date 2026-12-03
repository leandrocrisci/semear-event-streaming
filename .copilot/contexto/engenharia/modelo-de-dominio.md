# Modelo de domínio

Este resumo descreve os grupos de entidades identificados no código. As classes JPA são a referência para atributos, cardinalidades, constraints e nomes efetivos.

## Cadastros educacionais

- `Escola` e `EnderecoEscola`: instituições e seus dados de localização.
- `Curso`: oferta educacional associada a uma escola.
- `Aluno`, `Matricula` e `ProgressoAluno`: estudantes, vínculos e acompanhamento.
- `Professor`: profissionais associados ao domínio escolar.

## Avaliações

- `AvaliacaoCurso` e `AvaliacaoQualidade` representam avaliações distintas.
- `AvaliacaoStatus` participa do fluxo de estado das avaliações.
- Requests dedicados no pacote `dto/` definem contratos de algumas operações.

## Suprimentos e CRM

- `Produto` e `Pedido`: catálogo e pedidos relacionados ao contexto educacional.
- `CrmInteracao`, `CrmOferta` e `CrmTarefa`: atividades de relacionamento com escolas/cursos.

## Integrações e laboratório

- `SchemaImportado`: dados usados pelos fluxos de importação e contratos do Registro de Esquemas (Schema Registry).
- `lab/` contém entidades e tipos voltados ao laboratório Kafka/Avro; eles não devem ser confundidos com o modelo transacional principal.

## Regras para mudanças de domínio

1. Verifique a entidade, o serviço, o repositório, o controlador, o DTO, as migrações SQL e os consumidores da interface afetados.
2. Não infira cardinalidade ou nulabilidade apenas pelo nome da entidade; leia as anotações JPA e o esquema PostgreSQL.
3. Não incluir senhas, hashes, tokens ou dados sensíveis em eventos de integração.
4. Criar/alterar campos persistidos requer migração explícita e compatibilidade com os dados existentes.
5. Manter a documentação de importação sincronizada se colunas, vínculos ou validações mudarem.


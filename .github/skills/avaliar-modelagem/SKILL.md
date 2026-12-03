---
name: avaliar-modelagem
description: Avalia o modelo de domínio, entidades Java/JPA, esquema PostgreSQL, contratos e diagramas do Semear. Use ao revisar modelagem de dados, objetos, cardinalidades, constraints ou divergências entre código e documentação.
argument-hint: "[entidade, módulo ou arquivos a avaliar]"
---

# Avaliar modelagem

Faça uma avaliação baseada em evidências. O modo padrão é somente leitura: não altere código, migrações, diagramas ou documentação.

## Fontes a conferir

1. Entidades e enums em `backendJava/src/main/java/semear/event/streaming/model/`.
2. Mapeamentos JPA, serviços, repositórios, DTOs e controllers relacionados.
3. Migrações e scripts PostgreSQL atuais em `backendJava/src/main/resources/` e arquivos SQL pertinentes.
4. Tipos e contratos consumidos em `frontendWeb/src/`.
5. Diagramas em `frontendWeb/public/diagramas/` e documentação existente.

Confirme que os caminhos existem antes de citá-los. O código e o esquema efetivos prevalecem sobre diagramas ou documentos que possam estar desatualizados.

## Procedimento

1. Delimite o módulo solicitado e distinga o domínio transacional do laboratório Kafka/Avro.
2. Descreva o modelo conceitual: conceitos de negócio e responsabilidades.
3. Descreva o modelo lógico: entidades, identificadores, relações e cardinalidades confirmadas.
4. Descreva o modelo físico: tabelas, tipos, nulabilidade, chaves, constraints e índices evidenciados pelo SQL.
5. Compare esses níveis com os mapeamentos JPA, contratos de API e tipos da interface.
6. Registre divergências, riscos e informações ausentes sem completar lacunas por suposição.

## Regras

- Não deduza cardinalidade, nulabilidade ou cascade pelo nome de um campo; verifique anotações e constraints.
- Não trate DTO, entidade JPA, tabela e tipo TypeScript como objetos intercambiáveis.
- Não misture modelos do laboratório Kafka com persistência transacional sem evidência.
- Não inclua senhas, hashes, tokens ou outros dados sensíveis nos exemplos.
- Ao propor um ajuste, descreva o impacto e a migração/teste necessários, mas não aplique a mudança.

## Formato da resposta

1. Resumo do escopo e das fontes examinadas.
2. Tabela de entidades e relações confirmadas.
3. Achados classificados por gravidade, cada um com caminho e linha/elemento relevante.
4. Fatos, inferências e perguntas pendentes em grupos separados.
5. Recomendações priorizadas.
6. Rascunho Mermaid `erDiagram` somente se solicitado ou útil; marque claramente qualquer parte não confirmada.

# Plano de Implementação: CRM Educacional e Aprovação de Avaliações

**Projeto**: Semear — Portal de Gestão Educacional

---

## Framework técnico

- **Linguagem**: Java 25 e TypeScript
- **Framework**: Spring Boot 3.5.16 no portal atual; Spring Boot 3.3.1 no CRM-fonte
- **Build**: Maven Wrapper, npm e Vite
- **Banco de dados**: PostgreSQL
- **Frontend existente**: React 19, TypeScript e Fluent UI
- **CRM-fonte**: backend Spring Boot com conceitos de clientes, empresas, ofertas e reuniões; não contém frontend e seu README informa que o projeto está em desenvolvimento

## Visão geral

O plano incorpora seletivamente o CRM-fonte ao portal educacional atual, sem substituir a aplicação existente nem criar uma segunda interface ou uma base de dados paralela. A navegação hoje dedicada às avaliações será consolidada em uma área de CRM em português do Brasil, preservando as funcionalidades educacionais e os dados já existentes.

O CRM será adequado ao contexto de escolas e cursos e poderá incluir recursos apropriados de relacionamento — como histórico de interações, busca e acompanhamento — sem duplicar cadastros que o portal já mantém. As avaliações de escolas e cursos serão integradas ao fluxo de CRM com a etapa de aprovação solicitada. A atualização de Java/Spring deverá manter versões compatíveis entre o portal e o código reutilizado.

As alterações permanecem locais. Não fazem parte deste plano publicar, fazer push ou criar commits. Mudanças de esquema devem ser aditivas e preservar dados; decisões de produto ainda em aberto devem ser confirmadas antes de definir comportamentos irreversíveis.

## Resumo de impacto

| Área | Estado atual | Resultado desejado | Impacto principal |
|---|---|---|---|
| Navegação | Avaliações em módulos separados | Área de CRM unificada | Interface existente em pt-BR |
| Relacionamento | Cadastros educacionais existentes | Visão de CRM adequada a escolas e cursos | Reutilizar entidades e evitar duplicidade |
| Avaliações | Notas de escola (1–5) e curso (0–10) | Fluxo com submissão e aprovação | Banco, API e frontend |
| Plataforma | Java 25, Spring Boot 3.5.16 | Java/Spring em versões compatíveis e atuais | Backend e dependências do CRM |

## Escopo e critérios de preservação

- Integrar conceitos úteis do CRM-fonte à arquitetura atual; não transplantar o projeto incompleto como uma aplicação autônoma.
- Manter o React/Fluent UI, a API Spring Boot, o PostgreSQL, os cadastros existentes e as rotas que ainda sejam usadas por links ou integrações.
- Consolidar a navegação sem apagar dados ou desativar APIs de avaliação necessárias aos relatórios atuais.
- Localizar textos e fluxos novos do CRM para pt-BR.
- Incluir os recursos de CRM que agreguem ao contexto educacional; não presumir um funil comercial genérico nem duplicar registros de escola, curso, professor ou aluno.
- Validar licença e atribuição da origem antes de incorporar código.
- Não executar implantação em nuvem ou mudanças remotas.

## Questões em aberto e decisões de produto

- [ ] Q: No fluxo de avaliação, quem submete e quem toma a decisão final? “Etapa de aprovação administrada pelo professor” pode significar que professores enviam avaliações para aprovação de um administrador ou que professores atuam como aprovadores. Confirmar também quais perfis existentes representam professor e administrador.
- [ ] Q: A aprovação deve permitir somente aprovar/rejeitar ou também devolver para correção? Qual justificativa deve ser registrada?
- [ ] Q: As avaliações devem manter as escalas atuais (escola: 1–5; curso: 0–10) e seus comentários, ou precisam de critérios/rubricas com pesos? A sugestão conservadora é preservar as escalas e os dados atuais até confirmação.
- [ ] Q: Somente avaliações aprovadas devem alimentar médias, dashboards e relatórios? A política de publicação e agregação precisa ser definida antes de alterar esses resultados.
- [ ] Q: Quais registros devem ser tratados como contatos/contas do CRM? A proposta é usar os cadastros educacionais existentes como fonte principal e evitar cópias; confirmar se há outro público ou processo de relacionamento a incluir.
- [ ] Q: Entre os recursos de CRM sugeridos (histórico de interações, tarefas/lembretes de acompanhamento, busca/filtros e indicadores), quais são prioritários para a primeira entrega?

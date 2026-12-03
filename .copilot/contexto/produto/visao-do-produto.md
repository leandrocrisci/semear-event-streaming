# Produto: Semear — Portal de Gestão Educacional e Streaming

## Visão

Aplicação de gestão e acompanhamento de informações educacionais, com indicadores relacionados ao ODS 4 — Educação de Qualidade. O portal combina interface web e API REST para administrar cadastros, avaliações, suprimentos e recursos de acompanhamento.

## Escopo funcional observado

- Cadastros de escolas, endereços, cursos, alunos e professores.
- Avaliações de cursos e de qualidade de escolas.
- Produtos, pedidos, matrículas e progressos.
- Painel principal, relatórios e indicadores do ODS 4.
- CRM educacional para interações, tarefas e ofertas/parcerias associados a escolas e cursos.
- Laboratório de Kafka/Registro de Esquemas (Schema Registry) e importação de contratos para acompanhamento e estudo.
- Importação de cadastros por planilha Google Sheets, documentada em [Importação de dados](../../documentacao/operacoes/importacao-de-dados.md).

## Usuários e autorização

A interface web e o servidor implementam autenticação por token e distinção de operações administrativas. Verifique a configuração e as regras efetivas no código antes de assumir a autorização de qualquer rota ou ação.

## Fontes de verdade

- [README principal](../../../README.md): configuração e execução local.
- Entidades JPA: `backendJava/src/main/java/semear/event/streaming/model/`.
- Rotas da API: pacote `controller/`.
- Rotas e fluxos web: `frontendWeb/src/App.tsx` e `frontendWeb/src/pages/`.
- Migrações e scripts: `backendJava/src/main/resources/` e arquivos SQL na raiz.

## Limites

Use as entidades, os fluxos e as regras observados neste repositório como referência do domínio. Não introduza conceitos de negócio ou componentes técnicos sem evidência no código ou na documentação vigente.


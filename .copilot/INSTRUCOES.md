# Instruções para agentes neste projeto

## Contexto do produto

Este repositório contém o Semear, um portal de gestão educacional com laboratório de streaming de dados. Leia a [visão do produto](contexto/produto/visao-do-produto.md) e, para tarefas técnicas, a [arquitetura](contexto/engenharia/arquitetura.md), o [modelo de domínio](contexto/engenharia/modelo-de-dominio.md) e as [convenções](contexto/engenharia/convencoes.md).

## Regras de trabalho

- Confirme o estado atual do código antes de tomar decisões; a documentação histórica pode estar desatualizada.
- Identifique se a mudança pertence à interface React, à API Java/Spring, ao banco PostgreSQL ou à integração Kafka/Registro de Esquemas.
- Prefira mudanças localizadas. Não amplie o escopo nem altere módulos não envolvidos.
- Não invente regras de negócio, endpoints, tabelas, colunas ou comportamentos. Registre lacunas para decisão humana.
- Não execute scripts que apaguem ou recriem tabelas sem autorização explícita e confirmação do ambiente.
- Não exponha nem grave credenciais. Use variáveis de ambiente e arquivos `.example`.
- Para a interface web, valide ao menos com os comandos existentes em `frontendWeb/package.json`.
- Para o servidor, valide com o Maven Wrapper e use os testes existentes. Não presuma que há um executor de testes da interface instalado.
- Atualize a documentação diretamente relacionada quando uma mudança alterar comportamento, arquitetura, configuração ou procedimento operacional.
- Preserve alterações preexistentes do usuário e não faça commits sem solicitação.

## Limites da documentação

- O código atual, suas configurações e migrações ativas são as fontes de verdade funcional.
- Planos em `.github/modernize/` são artefatos do fluxo; não os mova nem renomeie.
- Documentos em [Referências históricas](documentacao/historico/) e documentos explicitamente legados não são instruções atuais.
- O WinUI 3 está ignorado pelo `.gitignore` da raiz nesta cópia; não o trate como módulo versionado sem confirmar com o usuário.


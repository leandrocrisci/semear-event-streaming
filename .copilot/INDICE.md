# Índice da documentação e dos prompts

Esta pasta reúne o contexto do Semear, os prompts de trabalho e a documentação técnica organizada. O conteúdo é específico deste repositório; não reutilize premissas de outros projetos.

## Comece por aqui

- [Instruções para agentes](INSTRUCOES.md)
- [Visão do produto](contexto/produto/visao-do-produto.md)
- [Arquitetura atual](contexto/engenharia/arquitetura.md)
- [Modelo de domínio](contexto/engenharia/modelo-de-dominio.md)
- [Convenções de engenharia](contexto/engenharia/convencoes.md)
- [Estratégia de testes](contexto/engenharia/testes.md)
- [Fluxo de trabalho](contexto/processo-de-desenvolvimento/fluxo-de-trabalho.md)

## Estrutura

```text
.copilot/
  agentes/          Papéis para análise, planejamento, implementação, teste e revisão
  habilidades/      Etapas reutilizáveis do ciclo de desenvolvimento
  contexto/
    produto/        Visão e escopo do domínio educacional
    engenharia/     Arquitetura, domínio, convenções e testes
    processo-de-desenvolvimento/
  documentacao/     Documentos do projeto organizados por assunto
```

## Documentação por assunto

- [Produto e ODS 4](documentacao/produto/)
- [Engenharia e arquitetura](contexto/engenharia/)
- [Banco de dados](documentacao/banco-de-dados/)
- [Estrutura da interface web](documentacao/interface-web/estrutura-interface-web.md)
- [Kafka e Registro de Esquemas](documentacao/integracoes/kafka/)
- [Operação e importação de dados](documentacao/operacoes/)
- [Qualidade e testes](documentacao/qualidade/)
- [Referências históricas](documentacao/historico/)
- [Projeto de engenharia de prompts](../documentacao/engenharia-de-prompts/README.md)

## Manutenção

1. O [README principal](../README.md) permanece como guia de instalação e execução.
2. O código e as configurações atuais prevalecem sobre documentos históricos.
3. Atualize o contexto de engenharia e os documentos afetados junto com mudanças relevantes.
4. Não mova planos de execução de `.github/modernize/`: o fluxo de modernização depende desses caminhos.
5. Não registre segredos, tokens, credenciais ou dados pessoais.
6. Esta pasta é uma biblioteca de contexto e instruções; nem todo cliente Copilot carrega seus arquivos automaticamente.


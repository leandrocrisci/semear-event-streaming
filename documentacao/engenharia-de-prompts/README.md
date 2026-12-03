# Engenharia de prompts no projeto

Este guia apresenta uma forma prática de estudar, criar, avaliar e manter instruções para agentes de IA neste repositório. A estrutura deve apoiar tanto o desenvolvimento do sistema quanto o estudo de streaming de dados, sem confundir recomendações de produção com o laboratório atual.

## Por que usar habilidades

O projeto mantém instruções e contexto em `.github/` e `.copilot/`. Ambas as pastas são compartilhadas no repositório; ainda assim, não assuma que o Copilot carregará automaticamente todo o conteúdo de `.copilot/`.

As habilidades deste projeto ficam em `.github/skills/<nome>/SKILL.md`. Esse formato é Markdown, é reconhecido pelo Copilot no VS Code e permite carregar instruções especializadas quando a tarefa é relevante. As habilidades podem ser invocadas pelo menu `/` ou selecionadas automaticamente pelo agente.

No harness Copilot, arquivos `.prompt.md` não são carregados como rotinas. O VS Code recomenda instruções globais e direcionadas para convenções, e habilidades para rotinas especializadas. O harness Local ainda aceita prompt files, mas está obsoleto e tem remoção prevista para fevereiro de 2027; não crie novos fluxos dependentes dele.

## Estrutura ativa para Copilot

As personalizações do Copilot ficam em `.github/`, que é descoberta pelo Copilot. `.copilot/` contém agentes, contexto e documentação complementar versionados no mesmo repositório, mas não é carregada automaticamente pelo Copilot. O preview Markdown atual do VS Code renderiza blocos Mermaid nativamente; extensões Mermaid adicionais só são necessárias para recursos diferentes desse preview.

| Camada | Local | Quando usar |
|---|---|---|
| Instruções do repositório | [`.github/copilot-instructions.md`](https://github.com/leandrocrisci/semear-event-streaming/blob/main/.github/copilot-instructions.md) | Objetivo didático, contexto confirmado, segurança e regras comuns a todo o projeto. |
| Instruções por arquivo | [`.github/instructions/`](https://github.com/leandrocrisci/semear-event-streaming/tree/main/.github/instructions) | Convenções Java/Spring, Kafka/Confluent e orientações de front-end conforme os arquivos editados. |
| Habilidades | [`.github/skills/`](https://github.com/leandrocrisci/semear-event-streaming/tree/main/.github/skills) | Rotinas em várias etapas carregadas quando pertinentes: estudar streaming, revisar fluxos, implementar ou documentar. |
| Contexto adicional | [`.copilot/contexto/`](https://github.com/leandrocrisci/semear-event-streaming/tree/main/.copilot/contexto) | Visão e detalhes de apoio; confronte com o código e não dependa do carregamento automático desses arquivos. |

Para estudar streaming use [`estudar-event-streaming`](https://github.com/leandrocrisci/semear-event-streaming/blob/main/.github/skills/estudar-event-streaming/SKILL.md). Para auditoria somente leitura, use [`revisar-event-streaming`](https://github.com/leandrocrisci/semear-event-streaming/blob/main/.github/skills/revisar-event-streaming/SKILL.md). O estudo deve partir do caso local e depois comparar com um cenário de produção; o tópico do laboratório configurado com réplica única não atende alta disponibilidade.

O Copilot combina instruções aplicáveis e habilidades sem uma regra geral de precedência entre arquivos. Mantenha as orientações compatíveis, específicas e curtas; teste a descoberta no mesmo harness e edição do VS Code em que serão usadas. Instruções orientam o agente, mas não substituem testes, revisão ou controles de segurança.

## Como começar

1. Escolha uma tarefa pequena e frequente, por exemplo, revisar um modelo de dados ou documentar um fluxo.
2. Descreva o resultado desejado e os arquivos que são fontes de verdade.
3. Declare explicitamente o escopo, o que não deve mudar e quais ações são permitidas.
4. Defina o formato da resposta e como verificar se ela está correta.
5. Salve a rotina como uma habilidade em `.github/skills/`.
6. Teste em uma conversa nova com exemplos diferentes; ajuste as instruções quando o resultado divergir do esperado.

Para criar ou revisar uma habilidade, use `/engenharia-de-prompts`. As rotinas de modelagem e documentação estão listadas em [Habilidades disponíveis](#habilidades-disponíveis).

## Estrutura de um bom prompt

Um prompt útil deixa explícitos:

| Parte | Pergunta que deve responder |
|---|---|
| Objetivo | Qual resultado concreto deve ser produzido? |
| Contexto | Quais fatos do projeto são relevantes e onde estão as fontes? |
| Entrada | Quais arquivos, trechos ou decisões devem ser considerados? |
| Escopo | O que está incluído e o que deve ficar fora? |
| Restrições | O que o agente não pode alterar, presumir ou expor? |
| Processo | Quais etapas ajudam a chegar ao resultado sem trabalho desnecessário? |
| Saída | Qual estrutura, idioma e nível de detalhe são esperados? |
| Verificação | Que evidências e critérios demonstram que a resposta está correta? |

Use exemplos quando eles esclarecerem formatos ou casos-limite. Evite instruções vagas como “seja especialista” sem critérios observáveis. Em vez de pedir uma cadeia de raciocínio privada, peça conclusões concisas, evidências verificáveis e incertezas explícitas.

O [modelo de habilidade e prompt](modelo-de-prompt.md) pode ser copiado para iniciar uma nova rotina.

## Como estudar engenharia de prompts

Consulte também [Estudo empresarial de engenharia de prompts e Java/Spring](estudo-empresarial.md) para práticas atuais, segurança de agentes, padrões Java aplicáveis ao backend e uma trilha de quatro semanas.

Uma trilha inicial de quatro semanas pode ser feita em sessões curtas e regulares; ajuste o ritmo à disponibilidade de cada pessoa.

### Semana 1 — Clareza e contexto

- Transforme pedidos genéricos em objetivos observáveis.
- Pratique prompts sem exemplos e com um exemplo simples.
- Compare contexto essencial com contexto irrelevante.
- Exercício: peça uma análise de uma entidade e indique arquivos de código e esquema como fontes.

### Semana 2 — Restrições e formato

- Especifique escopo, exclusões, idioma e formato da resposta.
- Pratique tabelas, listas, diagramas e estruturas com campos definidos.
- Aprenda a separar fatos confirmados, inferências e perguntas em aberto.
- Exercício: peça um diagrama ER sem permitir cardinalidades inferidas apenas por nomes.

### Semana 3 — Agentes, ferramentas e contexto

- Aprenda a diferença entre instruções sempre ativas e habilidades carregadas por tarefa.
- Defina quando uma habilidade deve ser usada e quais arquivos deve consultar.
- Delimite operações permitidas: leitura, geração de rascunho ou edição explicitamente autorizada.
- Exercício: crie uma habilidade de documentação que use o código atual como fonte e não altere código.

### Semana 4 — Avaliação e melhoria

- Crie exemplos de teste: caso comum, entrada incompleta e caso-limite.
- Avalie precisão, evidência, aderência ao escopo e utilidade da saída.
- Faça uma alteração por vez e compare resultados em uma conversa nova.
- Exercício: registre uma versão inicial, uma melhoria e o motivo da mudança.

## Rubrica de avaliação

Pontue cada critério de 0 a 2: 0 = ausente ou incorreto; 1 = parcial; 2 = claro e verificável.

| Critério | O que avaliar |
|---|---|
| Objetivo e escopo | A tarefa e os limites estão inequívocos? |
| Aderência às fontes | As conclusões apontam para código ou documentos existentes? |
| Formato de saída | O resultado tem estrutura adequada para o uso previsto? |
| Tratamento de incerteza | Fatos, inferências e lacunas estão separados? |
| Segurança e validação | Há proteção de dados e uma forma de verificar a saída? |

Use 8/10 como meta inicial, sem nota zero em aderência às fontes ou segurança. Essa rubrica é uma ferramenta didática do projeto, não uma medida universal de qualidade de modelos.

## Exemplo deste trabalho

O pedido desta avaliação foi convertido em uma especificação de tarefa:

- **Objetivo:** avaliar como organizar engenharia de prompts e rotinas de modelagem/documentação para o projeto.
- **Contexto:** portal educacional com React/TypeScript, Spring Boot/Java, PostgreSQL e laboratório Kafka; já existem diagramas e documentação local.
- **Pesquisa:** localizar exemplos Markdown públicos no GitHub e validar os formatos de customização atuais do VS Code.
- **Escopo:** criar somente habilidades e documentação em Markdown; não mudar código, endpoints, banco ou interface.
- **Restrições:** usar o código e a documentação do projeto como evidência; não importar conteúdo externo integralmente; remover referências obsoletas de outro produto.
- **Saída:** avaliação, guia de estudo, modelo reutilizável e habilidades práticas.
- **Aceite:** habilidades com metadados válidos, fontes citadas, referências antigas removidas e nenhum arquivo de aplicação alterado.

Esse exemplo demonstra como decompor uma solicitação ampla antes de pedir a execução. O resultado deve ser revisado por uma pessoa, especialmente quando as conclusões dependem de decisões de arquitetura ou negócio.

## Habilidades disponíveis

- [Estudar streaming de dados](https://github.com/leandrocrisci/semear-event-streaming/blob/main/.github/skills/estudar-event-streaming/SKILL.md): explica conceitos por meio do laboratório Semear e exercícios progressivos.
- [Revisar fluxo de streaming](https://github.com/leandrocrisci/semear-event-streaming/blob/main/.github/skills/revisar-event-streaming/SKILL.md): auditoria somente leitura de correção, segurança, desempenho e disponibilidade em Kafka/Confluent.
- [Engenharia de prompts](https://github.com/leandrocrisci/semear-event-streaming/blob/main/.github/skills/engenharia-de-prompts/SKILL.md): estudar, criar, testar e evoluir habilidades.
- [Avaliar modelagem](https://github.com/leandrocrisci/semear-event-streaming/blob/main/.github/skills/avaliar-modelagem/SKILL.md): examinar domínio, objetos e esquema com evidências.
- [Gerar modelagem UML](https://github.com/leandrocrisci/semear-event-streaming/blob/main/.github/skills/gerar-modelagem-uml/SKILL.md): preparar diagramas de classes, ER e sequência.
- [Documentar projeto](https://github.com/leandrocrisci/semear-event-streaming/blob/main/.github/skills/documentacao-de-projeto/SKILL.md): estruturar documentação moderna e registros de decisão.

## Referências consultadas

- [VS Code — Agent Skills](https://code.visualstudio.com/docs/agent-customization/agent-skills): formato, locais suportados e verificação de habilidades.
- [VS Code — Prompt Files](https://code.visualstudio.com/docs/agent-customization/prompt-files): formato `.prompt.md` e situação do harness Local.
- [VS Code — Custom Instructions Reference](https://code.visualstudio.com/docs/agents/reference/custom-instructions-reference): formatos, caminhos e escopo das instruções por arquivo; não há precedência geral entre arquivos Copilot aplicáveis.
- [VS Code — Markdown](https://code.visualstudio.com/docs/languages/markdown): preview Markdown integrado e renderização Mermaid nativa.
- [Apache Kafka — Broker Configs 4.2](https://kafka.apache.org/42/configuration/broker-configs/): relação entre `acks=all`, réplicas no ISR e `min.insync.replicas`. A arquitetura do projeto deve consultar a documentação da versão efetivamente usada.
- [Apache Kafka — Producer Configs 4.4](https://kafka.apache.org/44/configuration/producer-configs/): requisitos e comportamento de idempotência do produtor. Confirme defaults conforme a versão do cliente no projeto.
- [Spring for Apache Kafka — Retry topics](https://docs.spring.io/spring-kafka/reference/retrytopic/how-the-pattern-works.html): explica retry/DLT e alerta sobre perda de garantias de ordenação com tópicos de retry não bloqueante.
- [Confluent — Schema Evolution](https://docs.confluent.io/platform/current/schema-registry/fundamentals/schema-evolution.html): semântica de compatibilidade backward e transitive.
- [GitHub — Awesome Copilot: arquitetura](https://github.com/github/awesome-copilot/tree/main/skills/architecture-blueprint-generator): exemplo de habilidade com análise arquitetural, dados, testes e implantação; usar como referência, não copiar integralmente.
- [Mermaid — diagramas de classes](https://github.com/mermaid-js/mermaid/blob/develop/packages/mermaid/src/docs/syntax/classDiagram.md), [ER](https://github.com/mermaid-js/mermaid/blob/develop/packages/mermaid/src/docs/syntax/entityRelationshipDiagram.md) e [sequência](https://github.com/mermaid-js/mermaid/tree/develop/packages/mermaid/src/docs/syntax): sintaxe textual de diagramas versionáveis.
- [OpenAI Cookbook — técnicas para melhorar confiabilidade](https://github.com/openai/openai-cookbook/blob/main/articles/techniques_to_improve_reliability.md): exemplos de avaliação e confiabilidade; considere a data e o modelo descrito em cada artigo.
- [arc42 — template de arquitetura](https://github.com/arc42/arc42-template/tree/main/EN): referência de estrutura arquitetural. O template principal está em AsciiDoc, não é um arquivo Markdown pronto para importar.

Os exemplos públicos são referências de abordagem. As habilidades criadas para este repositório foram escritas para seu domínio, sua arquitetura e seus limites.

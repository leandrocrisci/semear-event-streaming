# Avaliação de engenharia de prompts e documentação

**Data:** 28/11/2026  
**Escopo:** documentação, habilidades Markdown e customizações para agentes.  
**Limite:** nenhum código, endpoint, esquema de banco ou comportamento da aplicação foi alterado.

## Resumo

O projeto já tem base útil de contexto de engenharia e produto em `.copilot/`, além de diagramas editáveis e uma área de documentação UML na interface. Porém, a pasta `.copilot/` está excluída pelo `.gitignore` e, portanto, esse contexto não é compartilhado como parte do repositório. A recomendação é manter as novas rotinas versionáveis em `.github/skills/` e a trilha de estudo em `documentacao/engenharia-de-prompts/`.

Os arquivos `.prompt.md` não foram escolhidos como formato principal. A documentação atual do VS Code informa que eles são executados no harness Local, cuja remoção está prevista para fevereiro de 2027; habilidades são o formato indicado para novos fluxos reutilizáveis no Copilot.

## O que já existe no projeto

- O contexto local descreve o produto, a arquitetura, o modelo de domínio, convenções e testes. O modelo já separa entidades de negócio do laboratório Kafka/Avro.
- `frontendWeb/src/pages/Documentacao.tsx` apresenta diagramas de arquitetura, entidade-relacionamento e fluxos, além de uma seção UML.
- `frontendWeb/public/diagramas/` contém fontes Draw.io e prévias SVG para arquitetura, modelo de dados e fluxos; há também uma fonte de diagrama de classes.
- `.github/instructions/semear.instructions.md` contém instruções de projeto versionáveis.
- A aplicação já apresenta uma funcionalidade de documentação/diagramas; os novos arquivos acrescentam rotinas para agentes, não uma funcionalidade visual ou endpoint.

## Lacunas e decisões recomendadas

| Observação | Recomendação |
|---|---|
| Contexto e processos em `.copilot/` não são versionados | Criar habilidades compartilháveis em `.github/skills/`; preservar o contexto local existente sem mudar a regra de exclusão. |
| Modelos e diagramas existem, mas dependem de atualização manual | Criar uma habilidade que compare código JPA, SQL, contratos TypeScript e diagramas, identificando divergências antes de propor alterações. |
| Não há uma rotina única de documentação arquitetural no formato de trabalho do agente | Criar uma habilidade de documentação que produza rascunhos concisos, ADRs e diagramas com evidências. |
| Diagramas existentes são Draw.io | Manter Draw.io como fonte editável atual; usar Mermaid como complemento opcional para diagramas textuais em Markdown, sem substituir ou duplicar fontes automaticamente. |
| Há mais de uma camada e um laboratório de integração | Separar modelo transacional principal de contratos/entidades do laboratório Kafka, evitando generalizações sobre todo o produto. |

## Pesquisa no GitHub

### Referências aproveitáveis

1. **`github/awesome-copilot` — `architecture-blueprint-generator/SKILL.md`**  
   Demonstra uma habilidade Markdown que organiza a análise em arquitetura, limites, dados, segurança, comunicação, testes e implantação. É útil como lista de tópicos; o conteúdo amplo e parametrizado não deve ser copiado sem adaptação. O repositório declara licença MIT.

2. **`mermaid-js/mermaid` — documentação Markdown de diagramas**  
   As páginas de diagramas de classe, ER e sequência mostram como manter modelos textuais versionados e revisáveis. Para este projeto, Mermaid é complementar aos arquivos Draw.io existentes, não uma substituição automática.

3. **`openai/openai-cookbook` — `articles/techniques_to_improve_reliability.md`**  
   Reúne exemplos de técnicas de confiabilidade. Use como material de estudo e confira a data, o modelo e as limitações de cada exemplo antes de aplicá-lo.

4. **`arc42/arc42-template`**  
   É uma referência de organização de documentação arquitetural, incluindo decisões e requisitos de qualidade. O template principal consultado está em AsciiDoc e é mais abrangente que o necessário para adotar integralmente neste projeto; recomenda-se selecionar as seções úteis.

### Compatibilidade no VS Code

- [Agent Skills](https://code.visualstudio.com/docs/agent-customization/agent-skills) são pastas com `SKILL.md`; para o Copilot, o local de workspace documentado é `.github/skills/`.
- [Prompt files](https://code.visualstudio.com/docs/agent-customization/prompt-files) usam `.prompt.md`, mas o Local harness está obsoleto e será removido em fevereiro de 2027.
- A documentação recomenda verificar descoberta e qualidade separadamente: abrir uma conversa nova, confirmar a habilidade no menu `/`, executá-la em tarefa representativa e revisar o resultado e as ferramentas usadas.

## Resultado criado

- `documentacao/engenharia-de-prompts/README.md`: introdução, roteiro de estudo, rubrica, exemplo desta avaliação e referências.
- `documentacao/engenharia-de-prompts/modelo-de-prompt.md`: estrutura reutilizável para novas habilidades.
- `.github/skills/engenharia-de-prompts/SKILL.md`: criação, avaliação e melhoria de instruções.
- `.github/skills/avaliar-modelagem/SKILL.md`: revisão de domínio, objetos e esquema com evidências.
- `.github/skills/gerar-modelagem-uml/SKILL.md`: geração de rascunhos Mermaid para UML, ER e sequência.
- `.github/skills/documentacao-de-projeto/SKILL.md`: documentação moderna, ADRs e manutenção doc-as-code.

## Limites

Esses arquivos padronizam tarefas de agentes e estudo; não implementam recursos da aplicação. As habilidades não garantem que o agente seja selecionado ou que um diagrama esteja correto: cada resultado precisa ser validado contra o código, as migrações, os contratos e as regras aprovadas.

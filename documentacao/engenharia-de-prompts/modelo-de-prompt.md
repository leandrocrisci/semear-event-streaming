# Modelo de habilidade e prompts de trabalho

## Criar uma habilidade reutilizável

Copie esta estrutura para `.github/skills/<nome>/SKILL.md`. Mantenha o nome do diretório igual ao valor `name`.

```markdown
---
name: nome-curto-em-kebab-case
description: O que a habilidade faz e quando deve ser usada.
argument-hint: "[arquivo, módulo ou objetivo opcional]"
---

# Nome da habilidade

## Quando usar
Descreva as solicitações que devem carregar esta habilidade.

## Fontes de verdade
Liste os arquivos e dados que devem ser inspecionados. Confirme se existem.

## Procedimento
1. Inspecione as fontes relevantes.
2. Separe fatos confirmados, inferências e lacunas.
3. Produza o resultado no formato definido.
4. Verifique evidências, links e critérios de aceite.

## Limites
- Não invente regras ou detalhes ausentes.
- Não altere código ou dados, a menos que o usuário peça explicitamente.
- Não exponha segredos, tokens ou dados pessoais.

## Formato da saída
Defina se a resposta deve conter resumo, evidências, recomendações, perguntas ou arquivos.

## Critérios de qualidade
Explique como reconhecer uma resposta completa e verificável.
```

## Antes de publicar

- Confirme que `name` contém apenas letras minúsculas, números e hífens e corresponde ao diretório.
- Escreva uma `description` específica, incluindo quando usar a habilidade.
- Remova instruções contraditórias e etapas sem finalidade clara.
- Teste a habilidade em uma conversa nova com pelo menos três casos representativos.
- Registre lacunas observadas e altere uma parte por vez.

## Prompt para estudar um conceito do laboratório

Copie e preencha os campos entre colchetes. Para um estudo recorrente, peça ao Copilot para usar `/estudar-event-streaming`.

```text
Quero estudar [conceito] no contexto de streaming de dados.

Objetivo: ao final, quero conseguir [explicar, desenhar ou implementar algo observável].
Nível atual: [iniciante / intermediário / já conheço ...].
Use como fonte o código atual em [arquivo ou módulo]; leia-o antes de responder.

Ensine em português, preservando os termos técnicos em inglês. Comece com um modelo mental simples, conecte à implementação real e depois compare com produção. Separe fatos do repositório, recomendações e suposições. Não altere arquivos nem execute operações no ambiente.

Inclua um exemplo pequeno do Semear, uma pergunta para eu tentar responder e uma tarefa curta. Depois mostre a resposta esperada com explicação. Aponte limites de segurança, desempenho, entrega e disponibilidade que sejam pertinentes ao conceito; não sugira configuração sem explicar pré-requisitos e trade-offs. Para informações atuais de produto, consulte fontes oficiais e informe os links e versões relevantes.
```

## Prompt para pedir uma melhoria de código

```text
Objetivo: [comportamento desejado e razão de estudo].
Escopo: [módulo/arquivos incluídos] e [o que não deve mudar].
Leia as instruções aplicáveis e a implementação atual antes de propor mudanças.
Explique primeiro o conceito e o plano curto; então implemente apenas este escopo.
Considere segurança, desempenho proporcional à carga, disponibilidade e compatibilidade do fluxo de eventos. Diferencie configuração de laboratório e de produção. Não exponha segredos ou dados pessoais.
Critérios de aceite: [resultado e casos de sucesso/falha].
Verificação: descubra comandos existentes, execute somente verificações pertinentes e relate resultados reais. Não faça commit.
```

## Prompt para uma revisão somente leitura

```text
Use /revisar-event-streaming para revisar [fluxo ou pasta], sem editar arquivos.
Mostre o caminho do evento e examine entrega/duplicatas, evolução de schema, segurança, retries/erros, observabilidade, capacidade e recuperação.
Para cada achado, cite arquivo e evidência, cenário de impacto, gravidade, recomendação e forma de confirmar. Separe comportamento atual do laboratório de requisitos de produção. Não conclua que existe alta disponibilidade sem evidência de topologia, réplicas e recuperação. Não copie credenciais dos arquivos.
```

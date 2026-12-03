---
name: gerar-modelagem-uml
description: Gera rascunhos de diagramas UML e de dados a partir do código e dos contratos reais do Semear. Use para diagramas de classes, ER, sequência, componentes ou revisão de diagramas existentes.
argument-hint: "[tipo de diagrama e módulo]"
---

# Gerar modelagem UML

Produza diagramas legíveis, rastreáveis e coerentes com a implementação. O comportamento padrão é entregar um rascunho na resposta; só grave ou substitua arquivos quando o usuário pedir explicitamente.

## Escolha do diagrama

- **Classes:** estrutura de objetos, atributos relevantes e associações confirmadas.
- **ER:** tabelas/entidades persistidas, chaves e cardinalidades do esquema.
- **Sequência:** participantes e mensagens observadas em um fluxo real.
- **Componentes:** limites entre interface, API, persistência e integrações existentes.

Use Mermaid em blocos Markdown quando um diagrama textual facilitar revisão e diffs. Preserve Draw.io como formato existente; não crie duas fontes concorrentes para o mesmo diagrama sem decisão do usuário.

## Procedimento

1. Identifique o módulo e leia classes, anotações, métodos, contratos e migrações relevantes.
2. Use nomes e relações conforme as fontes; informe caminhos/linhas de origem.
3. Inclua somente atributos e operações úteis ao objetivo. Omita dados sensíveis.
4. Marque abstrações e detalhes desconhecidos como pendentes, em vez de inventá-los.
5. Escreva o código Mermaid no tipo de diagrama apropriado.
6. Revise sintaxe, cardinalidades e consistência com as fontes antes de entregar.

## Regras de modelagem

- Não transforme uma dependência de serviço em associação persistente.
- Não infira cardinalidade a partir de nomes ou de uma tela; confirme os mapeamentos e constraints.
- Em diagramas de sequência, não invente chamadas, eventos ou respostas que não estejam demonstrados.
- Diferencie estado atual de proposta futura.
- Se o escopo for grande, proponha diagramas menores por módulo.

## Entrega

Inclua o diagrama, o tipo e o escopo, as fontes consultadas, as simplificações e as perguntas em aberto. Se solicitado a salvar, use o diretório e o padrão já adotados e preserve os demais arquivos.

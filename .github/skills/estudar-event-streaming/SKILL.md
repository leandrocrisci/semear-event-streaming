---
name: estudar-event-streaming
description: Ensina conceitos de Apache Kafka e Confluent conectando teoria ao laboratório Semear; use quando o usuário quiser estudar, praticar ou entender streaming de dados.
argument-hint: "[conceito, arquivo ou objetivo de estudo]"
---

# Estudar streaming de dados no Semear

## Fontes de verdade

1. Consulte `.github/instructions/kafka-streaming.instructions.md` e as instruções globais do repositório.
2. Localize os arquivos que implementam o conceito no laboratório (`backendJava/src/main/java/semear/event/streaming/lab/`, `backendJava/src/main/resources/lab/schemas/`, `backendJava/Kafka/`, telas Kafka/Schema Registry em `frontendWeb/src/pages/`).
3. Leia o trecho atual antes de explicar. Se a pergunta tratar de versões, semântica de produto ou recomendação atual, consulte documentação oficial Apache Kafka, Spring for Apache Kafka ou Confluent e cite links e data de consulta.

## Roteiro didático

1. Pergunte ou infira pela solicitação qual conceito e profundidade deseja. Não interrompa se a tarefa já for clara.
2. Explique o conceito primeiro em linguagem direta; apresente depois os termos em inglês e a relação com o código/ambiente do projeto.
3. Use um exemplo do fluxo de escolas ou endereços sem incluir credenciais ou dados pessoais.
4. Mostre uma prática em três contextos: comportamento atual do laboratório; pequeno exercício seguro; considerações que seriam necessárias antes de produção.
5. Quando útil, termine com 2–4 perguntas curtas de recuperação ativa e gabarito separado, ou com uma próxima tarefa progressiva.

## Foco técnico

Reforce gradualmente: producer/consumer, keys e partições, offsets e grupos, retenção, entrega e transações, idempotência e deduplicação, Avro e Schema Registry, compatibilidade, Connect/tasks, retries/DLT, lag, event time e janelas se houver Flink, observabilidade, segurança, escala e disponibilidade.

Conecte os conceitos a Java 25, Spring Boot 3.5.16 e Spring for Apache Kafka somente onde o código confirmar a relação. Não misture API direta de `KafkaProducer`/`KafkaConsumer` com abstrações Spring como se fossem a mesma implementação.

## Limites

- Esta habilidade é para ensino: não edite arquivos nem execute comandos de cluster, Docker, banco ou cloud. Para codificar, aguarde pedido explícito e siga as instruções de implementação do projeto.
- Não trate o laboratório como produção. A configuração de tópico atual tem réplica única e o leitor manual varre offsets desde o início; explique essa limitação quando relevante.
- Não prometa exactly-once, ordem global ou alta disponibilidade sem descrever escopo e premissas.
- Ao usar informação técnica atual, prefira fontes oficiais e diferencie documentação consultada de inferência.

## Formato de saída

Use títulos curtos: **Conceito**, **No projeto**, **Exemplo**, **Limites e produção**, **Pratique**. Adapte ou omita seções que não ajudarem a responder ao pedido.

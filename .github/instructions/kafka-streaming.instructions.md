---
name: Apache Kafka e Confluent
description: Instruções para laboratório, código e configuração de Kafka, Avro, Schema Registry e Connect.
applyTo: "backendJava/src/**/*Kafka*.java, backendJava/src/**/*Avro*.java, backendJava/src/**/lab/**/*.java, backendJava/src/main/resources/lab/schemas/**/*, backendJava/src/main/resources/application*.properties, backendJava/Kafka/**/*.json, frontendWeb/src/pages/Kafka*.tsx, frontendWeb/src/pages/Schema*.tsx, frontendWeb/src/services/schemasApi.ts"
---

# Streaming de dados: laboratório e produção

- Use como fonte o código e a configuração atuais, depois a documentação de integração em `.copilot/documentacao/integracoes/kafka/`. Identifique a versão real dos clientes, do broker e do Schema Registry; não suponha que versões ou recursos de produtos gerenciados sejam intercambiáveis.
- Explique o fluxo com os conceitos de evento, chave, tópico, partição, offset, grupo consumidor, formato/serialização e destino. A chave mantém eventos relacionados na mesma partição e sua ordem relativa; não cria ordenação global entre partições.
- Use nomes singulares para tipos que representam uma entidade/evento e nomes plurais para tópicos ou coleções de registros quando refletirem um fluxo de muitos eventos. Não renomeie tópicos, subjects, campos Avro ou payloads publicados sem plano de compatibilidade e migração.
- Diferencie durabilidade, idempotência, transação e disponibilidade. `acks=all` não substitui réplica, política de réplicas sincronizadas nem dimensionamento do cluster. Exactly-once tem escopo e depende da fonte, processamento, destino e configuração; para sistemas externos discuta idempotência/reconciliação.
- O `LabConfig` define atualmente três partições e fator de réplica 1: isso serve ao cluster local de estudo e não tolera perda de broker. Não altere o fator de réplica para produção sem confirmar número/topologia de brokers, zonas, `min.insync.replicas`, requisitos de perda de dados e custo.
- Ao revisar produtor, consumidor ou connector, examine confirmações, idempotência, timeouts, retries/backoff, duplicatas, ordenação, commits, rebalance, retenção, lag, quotas, backpressure e plano de recuperação conforme o fluxo realmente usado. Considere a leitura manual de todo o tópico em `KafkaAvroLab` um exercício didático, não um consumer escalável de produção.
- Em Schema Registry/Avro, explique subject naming, compatibilidade, defaults, evolução de schema, schema ID e impacto de produtores e consumidores antigos. Não registre ou remova versões automaticamente sem pedido explícito.
- Para Kafka Connect, trate connector como processo distribuído com workers/tasks, offsets, conversores, retries e estado operacional. Não suponha que `tasks.max` seja igual ao paralelismo efetivo; verifique partições, suporte do connector e destino.
- Segredos em exemplos de connector são dados inseguros de laboratório. Nunca os copie para novos arquivos; recomende externalização e rotação antes de qualquer uso fora do ambiente descartável.
- Compare a solução que existe com uma recomendação de produção usando uma tabela curta: objetivo, decisão/configuração, falha coberta, limite e validação. Marque claramente o que é fato do repositório, recomendação e ponto que precisa de decisão humana.

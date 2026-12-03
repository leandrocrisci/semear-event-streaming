---
name: revisar-event-streaming
description: Faz revisão somente leitura de fluxos Kafka/Confluent e backend Java quanto a correção, segurança, desempenho e disponibilidade; use para auditoria, melhoria ou revisão de arquitetura.
argument-hint: "[módulo, fluxo ou arquivo]"
---

# Revisar fluxo de streaming

## Procedimento

1. Leia instruções globais, instruções aplicáveis por arquivo e o pedido. Declare o limite do sistema revisado (produtor, broker, schema, consumidor, Connect, banco, observabilidade).
2. Inspecione código, versões, propriedades, schemas, tópico, connector, documentação e testes relevantes. Ignore documentos históricos como fonte de comportamento atual.
3. Desenhe o caminho do evento e seus limites de falha. Confirme key/partição, registro do schema, confirmação de publicação, consumo, transformação, escrita, commit/retry e tratamento de duplicatas.
4. Avalie, com evidência do repositório: correção e semântica de entrega; autenticação, autorização, TLS, ACLs e exposição de dados; concorrência, backpressure, batching, tamanho, timeout e lag; réplicas, ISR, zonas, recovery, DLQ e recuperação operacional.
5. Separe achados em: confirmado no código; risco/inferência; recomendação de produção; decisão ainda necessária. Dê gravidade e consequência concreta.
6. Para recomendação atual ou específica de produto, confirme em fonte oficial atual e cite URL e data. Não derive garantias somente de nomes de propriedades.

## Escopo e cautelas

- Revisão padrão é somente leitura: não altere código, cluster, schemas, connector, banco ou nuvem.
- Separe laboratório local de produção. O tópico do laboratório usa réplica 1, o produtor explícito em `KafkaAvroLab` espera síncrono até 10 segundos, e o consumidor percorre offsets desde o começo; avalie isso no contexto da finalidade, não como defeito automático.
- Não trate `acks=all` como HA por si só, retries como garantia de ausência de perdas/duplicatas, nem transação Kafka como transação distribuída com PostgreSQL ou APIs externas.
- Nunca inclua valores de segredos ou payloads pessoais no relatório. Marque exemplo local com credencial explícita como risco de configuração, sem reproduzi-la.
- Não corrija achados nesta habilidade. Se houver pedido de implementação, descreva uma mudança pequena e critérios de aceitação em separado.

## Relatório

| Gravidade | Evidência (arquivo/configuração) | Cenário de falha ou impacto | Recomendação | Como verificar |
|---|---|---|---|---|

Depois da tabela, inclua o fluxo revisado, premissas e lacunas. Priorize correção e segurança antes de tuning de throughput. Se não encontrar problema em uma área, diga o que foi inspecionado; não declare auditoria completa fora do escopo.

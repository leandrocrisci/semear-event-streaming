Este documento registra a implementação do módulo de importação, das operações de criação, consulta, atualização e exclusão de esquemas e do estudo de contratos. A compilação e a execução precisam ser confirmadas no ambiente do projeto.

## O que foi criado

### Servidor (pacote `semear.event.streaming`)

`SchemaImportado` (modelo), `SchemaImportadoRepository` e `schemas_importados.sql`: a tabela guarda o endereço da API, o identificador do assunto (subject), o esquema gerado, uma amostra JSON e a situação no Schema Registry (Gerado, Registrado, Alterado ou Erro).
`SchemaImportadoService` e `SchemaImportadoController` (`/api/schemas`): importam, listam, consultam, alteram, registram e excluem dados. Também validam um JSON conforme o contrato e simulam uma nova versão.
`AvroUtil`: gera o esquema a partir do JSON, valida e compara versões. Não exige a biblioteca Avro.
`SchemaRegistryHttp`: chama o Schema Registry pelo `HttpClient` do JDK.

### Interface web

A página `SchemaRegistry.tsx` tem as abas Importar endereço da API e Contratos, implementadas nos arquivos `SchemaImportacao.tsx` e `SchemaContratos.tsx`.
`schemasApi.ts` contém as funções de chamada à API.

## Como a importação funciona

O que você informa: o módulo e o endereço da API.
O que o servidor faz: lê o JSON e considera todos os itens da lista para descobrir os campos. Um campo ausente ou nulo em algum item vira união com `null` e valor padrão `null`. Números inteiros viram `long`, e objetos aninhados viram registros.
O que você faz depois: revisa o esquema em uma janela de edição e clica em Salvar e registrar. Nada é enviado ao Schema Registry antes disso.
Reimportação: gera o esquema novamente e substitui o salvo; a tela pede confirmação antes.

Estudo de contratos: a aba Contratos mostra os campos (tipo, aceita `null`, valor padrão) e valida um JSON, começando pelo primeiro item lido. Também simula uma nova versão: mostra `BACKWARD`, `FORWARD` e `FULL` com o motivo e, se o esquema já estiver registrado, o veredito do Schema Registry. Há cinco exercícios prontos, como campo novo com e sem valor padrão e troca de tipo, que carregam a alteração no simulador.

## Configuração

No `schemasApi.ts`, confira as linhas marcadas como AJUSTE: o nome da instância Axios e o prefixo `/api/schemas`. Confira também as propriedades em `application.properties`:

```properties
schemaregistry.url=http://localhost:8081
schemas.importacao.hosts-permitidos=localhost,127.0.0.1,host.docker.internal
```

Se o servidor rodar dentro do Docker, o endereço passa a ser `http://schema-registry:8081`.
Restrinja `/api/schemas/**` a administradores. A importação faz o servidor chamar um endereço externo; por isso existe a lista de hosts permitidos.
Os caminhos de importação do Jackson usam `com.fasterxml.jackson.databind`. O Spring Boot 4.x usa Jackson 3 e pode exigir outros pacotes.

## Alterações em Professor

Como o `ProfessorService` e as classes do laboratório que publicam Escola não foram analisados nesta orientação, os passos abaixo indicam uma abordagem, não uma alteração exata. Confira a implementação atual antes de aplicá-los.

1. Contrato. O esquema gerado pode espelhar a resposta da API, com identificador do banco, escola inteira e kafkaPartition, kafkaOffset e kafkaTimestamp. Esses dados não devem fazer parte do contrato. Na janela de edição, ajuste o conteúdo e registre como `professores-value`:

json
{
  "type": "record", "name": "Professor",
  "namespace": "semear.event.streaming.avro",
  "fields": [
    {"name": "uuid", "type": "string"},
    {"name": "nome", "type": "string"},
    {"name": "email", "type": ["null", "string"], "default": null},
    {"name": "telefone", "type": ["null", "string"], "default": null},
    {"name": "especialidade", "type": ["null", "string"], "default": null},
    {"name": "biografia", "type": ["null", "string"], "default": null},
    {"name": "escolaUuid", "type": ["null", "string"], "default": null}
  ]
}

senha e senhaHash ficam fora de propósito.

2. Entidade Professor e tabela. Confira se Professor tem `uuid` e os campos de sincronização usados por Escola. Use as mesmas anotações e nomes de coluna da classe Escola; o SQL abaixo supõe esses nomes e deve ser ajustado ao código atual:

java
@Column(unique = true, length = 36) private String uuid;
// syncOrigem, kafkaPartition, kafkaOffset, kafkaTimestamp: iguais aos da Escola
@PrePersist void gerarUuid() { if (uuid == null) uuid = java.util.UUID.randomUUID().toString(); }
sql
ALTER TABLE professores ADD COLUMN uuid VARCHAR(36) UNIQUE;
UPDATE professores SET uuid = gen_random_uuid()::text WHERE uuid IS NULL;

3. `ProfessorService.salvar`. Em vez de gravar somente no banco, chame `ProfessorEventoPublisher.publicar(professor, escolaUuid)`. Ele busca o esquema mais recente de `professores-value` no Schema Registry e monta o evento Avro. Se o esquema não foi homologado, a operação falha com uma mensagem clara em vez de registrá-lo automaticamente.

4. Dependências e publicador Avro. Se ainda não tiver, adicione `io.confluent:kafka-avro-serializer` e `org.apache.avro:avro`, na mesma versão da Confluent Platform usada no arquivo Compose, com o repositório `https://packages.confluent.io/maven/`. Depois:

spring.kafka.producer.value-serializer=io.confluent.kafka.serializers.KafkaAvroSerializer
spring.kafka.producer.properties.schema.registry.url=http://localhost:8081
spring.kafka.producer.properties.auto.register.schemas=false
spring.kafka.producer.properties.use.latest.version=true

`auto.register.schemas=false` faz o publicador usar somente o esquema homologado na página.

### Dois cuidados

Administrador (id 4): tem `senhaHash`, que não deve ir no evento. Não encaminhe esse registro pelo fluxo Kafka, pois uma gravação de volta sem o hash pode apagar o acesso.
Vínculo com a escola: o Connect não converte `escolaUuid` em `escolaid` da tabela. O vínculo precisa ser resolvido pelo Java, como nos outros módulos.

### Integração implementada

O laboratório inclui agora Professores, com tópico `lab-professores`, subject `lab-professores-value` e vínculo `escola_uuid` → `escolas.uuid`. O contrato está em `src/main/resources/lab/schemas/professor.avsc`; não inclui senha, hash, id relacional ou metadados de Kafka.

O Schema Registry não registra esquemas automaticamente ao consultar `/api/lab/modulos` nem ao iniciar o servidor. A homologação é explícita pela aba Homologação do Schema Registry; a rota administrativa correspondente é `POST /api/lab/{modulo}/schema/registrar`. Registros pendentes ou desatualizados não habilitam a criação de eventos de teste.

### Aplicação no banco

Com o PostgreSQL do laboratório, execute `src/main/resources/migration_009_professores_lab.sql` uma vez, depois das migrações anteriores. Ela adiciona UUID e metadados Kafka à tabela, preenche UUIDs dos professores existentes (incluindo o administrador), cria índice único e atualiza `pg_gravado_em` em cada gravação. UUID usa `VARCHAR(36)`, o mesmo tipo de `escolas.uuid`.

Depois reinicie o servidor, abra Schema Registry → Homologação e registre `lab-professores-value`. Na página Kafka, escolha Professores, selecione uma escola e crie um registro de teste; após a transferência para Kafka, use “Gravar no PostgreSQL”. A operação de inserção ou atualização altera apenas os campos do contrato e os metadados, sem modificar `senha_hash`.
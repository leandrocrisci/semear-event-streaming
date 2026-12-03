Sem a preocupação de volume, o desenho fica mais simples e mais fiel ao que você quer estudar. Os lotes e comparações de tempo saem, e entra um fluxo único para todos os módulos.

Desenho
POST /api/lab/{modulo}
   │  valida contra o schema Avro
   ▼
CAMADA 1  Memória ── virtual thread dorme 60 s ──►  CAMADA 2  Kafka (Avro + Schema Registry)
(ConcurrentHashMap)                                       │
                                                          ├─ botão "Gravar no PostgreSQL" (Spring)
                                                          └─ Kafka Connect (opcional)
                                                                   ▼
                                                          CAMADA 3  PostgreSQL

Decisões:

Um módulo genérico de dados (lab). Cada cadastro é descrito por um arquivo `.avsc` (o esquema) e uma linha de configuração: tópico, tabela e campo de título. O código de memória, Kafka, PostgreSQL e painel principal é compartilhado. Adicionar Endereço ou Curso depois não exige criar outra classe de camada.
O esquema é enviado ao Schema Registry (já configurado no arquivo Compose, porta 8081). O identificador de assunto (subject) segue o padrão `lab-escolas-value`. O Spring o registra ao iniciar; o publicador só grava com um esquema registrado, e o painel mostra o identificador e a versão.
O registro é transferido, não copiado. Quando a thread publica no Kafka, o registro sai da memória. A página mostra onde ele está e a trilha de horários (memória → Kafka → PostgreSQL). Dois dados viajam nos cabeçalhos da mensagem Kafka: a thread que transferiu o registro e o horário de criação.
O PostgreSQL é atualizado por uma operação genérica de inserção ou atualização via JDBC, montada a partir do esquema. Ela não depende das entidades JPA e, por isso, funciona para qualquer módulo. É equivalente ao `ON CONFLICT (uuid)` usado pelo Connect.
A espera de 60 s é configurável (app.lab.atraso-segundos). Para testar rápido, use 5.
Escopo desta implementação: Escolas e Endereços (Fases A e B), conforme solicitado. Ambos usam o mesmo fluxo genérico; Curso fica para uma etapa futura.

Escolas e Endereços funcionam de ponta a ponta com esquemas Avro próprios. Para Endereços, a referência escola_uuid → escolaid é resolvida na operação genérica de inserção ou atualização via JDBC.

O que sai (se você chegou a criar): KafkaEscolaProducer/Reader/Service/Controller, KafkaTopicoReader, MensagemKafka, KafkaEndereco*, CursoVirtual* e a página VirtualThreads.tsx. As entidades continuam como estão. Os tópicos novos são lab-escolas e lab-enderecos, em Avro, separados dos tópicos antigos escolas e enderecos, que usam JSON e não são compatíveis.

Remova os conectores antigos, porque eles leem o tópico antigo:

powershell
curl.exe -X DELETE http://localhost:8083/connectors/escolas-jdbc-sink
curl.exe -X DELETE http://localhost:8083/connectors/enderecos-jdbc-sink

O segundo só se você o registrou. O Java precisa ser o 21 ou mais, por causa de Thread.ofVirtual().

1. Dependência e configuração

pom.xml

xml
<repositories>
  <repository>
    <id>confluent</id>
    <url>https://packages.confluent.io/maven/</url>
  </repository>
</repositories>

<dependency>
  <groupId>io.confluent</groupId>
  <artifactId>kafka-avro-serializer</artifactId>
  <version>7.5.0</version>
</dependency>

A versão 7.5.0 é a mesma do seu Schema Registry no arquivo Compose.

application.properties

properties
spring.kafka.bootstrap-servers=localhost:9092
app.lab.schema-registry-url=http://localhost:8081
app.lab.atraso-segundos=60
2. Banco (migration_008_lab_gravado_em.sql)

As colunas uuid, sync_origem e kafka_* de Escolas e Endereços já existem após as migrações anteriores. A migration_008_lab_gravado_em.sql adiciona pg_gravado_em e os triggers para ambas as tabelas:

sql
O SQL completo está em src/main/resources/migration_008_lab_gravado_em.sql. Aplique-o depois das migrações 005 e 006.
powershell
Get-Content .\src\main\resources\migration_008_lab_gravado_em.sql | docker exec -i PostgreSQL psql -U postgres -d semeardb
3. O schema de Escolas

src/main/resources/lab/schemas/escola.avsc

json
{
  "type": "record",
  "name": "Escola",
  "namespace": "semear.lab",
  "doc": "Cadastro de escola transferido entre memória, Kafka e PostgreSQL",
  "fields": [
    {"name": "uuid",     "type": "string"},
    {"name": "nome",     "type": "string"},
    {"name": "tipo",     "type": "string"},
    {"name": "telefone", "type": ["null", "string"], "default": null},
    {"name": "email",    "type": ["null", "string"], "default": null}
  ]
}

Os nomes dos campos são os nomes das colunas da tabela. Por isso, a operação genérica de inserção ou atualização funciona sem mapeamento.

4. Servidor: pacote `semear.event.streaming.lab`

Modulo.java e Referencia.java: o descritor de um módulo.

java
public record Referencia(String campo, String coluna, String tabelaRef) {}

public record Modulo(String nome, String titulo, String campoTitulo, String topico, String tabela,
                     Schema schema, List<Referencia> referencias) {
    public String subject() { return topico + "-value"; }
}

ModuloRegistry.java: a lista de módulos. Para adicionar um módulo, é uma linha mais um .avsc.

java
@Component
public class ModuloRegistry {

    private final Map<String, Modulo> modulos = new LinkedHashMap<>();

    public ModuloRegistry() throws IOException {
        add(new Modulo("escolas", "Escolas", "nome", "lab-escolas", "escolas",
                schema("escola.avsc"), List.of()));
        add(new Modulo("enderecos", "Endereços", "logradouro", "lab-enderecos", "enderecosescolas",
                schema("endereco-escola.avsc"), List.of(
                    new Referencia("escola_uuid", "escolaid", "escolas"))));
    }

    private void add(Modulo m) { modulos.put(m.nome(), m); }

    private Schema schema(String arquivo) throws IOException {
        try (InputStream in = new ClassPathResource("lab/schemas/" + arquivo).getInputStream()) {
            return new Schema.Parser().parse(in);
        }
    }

    public Modulo get(String nome) {
        Modulo m = modulos.get(nome);
        if (m == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Módulo desconhecido: " + nome);
        return m;
    }

    public Collection<Modulo> todos() { return modulos.values(); }
}

LabConfig.java: cria os tópicos.

java
@Configuration
public class LabConfig {
    @Bean
    KafkaAdmin.NewTopics topicosLab(ModuloRegistry registry) {
        return new KafkaAdmin.NewTopics(registry.todos().stream()
                .map(m -> TopicBuilder.name(m.topico()).partitions(3).replicas(1).build())
                .toArray(NewTopic[]::new));
    }
}

SchemaRegistryLab.java: registra os schemas.

java
@Component
public class SchemaRegistryLab {

    private static final Logger log = LoggerFactory.getLogger(SchemaRegistryLab.class);
    private final SchemaRegistryClient client;
    private final ModuloRegistry modulos;

    public SchemaRegistryLab(@Value("${app.lab.schema-registry-url}") String url, ModuloRegistry modulos) {
        this.client = new CachedSchemaRegistryClient(url, 100);
        this.modulos = modulos;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void registrarTodos() { modulos.todos().forEach(this::info); }

    /** Registrar o mesmo schema de novo é permitido e devolve o id existente. */
    public Map<String, Object> info(Modulo m) {
        try {
            client.register(m.subject(), new AvroSchema(m.schema()));
            SchemaMetadata md = client.getLatestSchemaMetadata(m.subject());
            return Map.of("registrado", true, "id", md.getId(), "versao", md.getVersion());
        } catch (Exception e) {
            log.warn("Schema Registry: falha em {}: {}", m.subject(), e.getMessage());
            return Map.of("registrado", false, "erro", String.valueOf(e.getMessage()));
        }
    }
}

Se o Schema Registry estiver incompatível, o register falha aqui, e a mensagem aparece na página.

MensagemLab.java

java
public record MensagemLab(String key, GenericRecord valor, int partition, long offset, long timestamp,
                          String thread, Long criadoEm) {}

KafkaAvroLab.java (camada 2)

java
@Component
public class KafkaAvroLab {

    private final String bootstrap;
    private final String registryUrl;
    private final KafkaProducer<String, Object> producer;

    public KafkaAvroLab(@Value("${spring.kafka.bootstrap-servers}") String bootstrap,
                        @Value("${app.lab.schema-registry-url}") String registryUrl) {
        this.bootstrap = bootstrap;
        this.registryUrl = registryUrl;
        Properties p = new Properties();
        p.put("bootstrap.servers", bootstrap);
        p.put("schema.registry.url", registryUrl);
        p.put("key.serializer", StringSerializer.class.getName());
        p.put("value.serializer", KafkaAvroSerializer.class.getName());
        p.put("acks", "all");
        p.put("auto.register.schemas", "false");   // só grava com schema já registrado
        p.put("use.latest.version", "true");
        this.producer = new KafkaProducer<>(p);
    }

    @PreDestroy
    void fechar() { producer.close(Duration.ofSeconds(3)); }

    public void publicar(Modulo m, GenericRecord rec, String thread, long criadoEm) throws Exception {
        ProducerRecord<String, Object> pr =
                new ProducerRecord<>(m.topico(), rec.get("uuid").toString(), rec);
        pr.headers().add("lab-thread", thread.getBytes(StandardCharsets.UTF_8));
        pr.headers().add("lab-criado-em", Long.toString(criadoEm).getBytes(StandardCharsets.UTF_8));
        producer.send(pr).get(10, TimeUnit.SECONDS);   // bloqueia a virtual thread até o Kafka confirmar
    }

    /** Lê o tópico inteiro (sem grupo, sem commit) e fica com o último registro de cada uuid. */
    public Map<String, MensagemLab> lerUltimoDeCadaChave(Modulo m) {
        Properties p = new Properties();
        p.put("bootstrap.servers", bootstrap);
        p.put("schema.registry.url", registryUrl);
        p.put("key.deserializer", StringDeserializer.class.getName());
        p.put("value.deserializer", KafkaAvroDeserializer.class.getName());
        p.put("enable.auto.commit", "false");

        Map<String, MensagemLab> ultimo = new LinkedHashMap<>();
        try (KafkaConsumer<String, Object> c = new KafkaConsumer<>(p)) {
            var infos = c.partitionsFor(m.topico());
            if (infos == null) return ultimo;
            List<TopicPartition> parts = infos.stream()
                    .map(i -> new TopicPartition(m.topico(), i.partition())).toList();
            c.assign(parts);
            c.seekToBeginning(parts);
            Map<TopicPartition, Long> fim = c.endOffsets(parts);

            while (parts.stream().anyMatch(tp -> c.position(tp) < fim.get(tp))) {
                for (ConsumerRecord<String, Object> r : c.poll(Duration.ofMillis(500))) {
                    if (r.value() == null) { ultimo.remove(r.key()); continue; }   // tombstone
                    String criado = header(r, "lab-criado-em");
                    ultimo.put(r.key(), new MensagemLab(r.key(), (GenericRecord) r.value(),
                            r.partition(), r.offset(), r.timestamp(), header(r, "lab-thread"),
                            criado != null ? Long.valueOf(criado) : null));
                }
            }
        } catch (Exception e) {
            throw new RuntimeException("Falha ao ler o Kafka: " + e.getMessage(), e);
        }
        return ultimo;
    }

    private String header(ConsumerRecord<?, ?> r, String nome) {
        Header h = r.headers().lastHeader(nome);
        return h == null ? null : new String(h.value(), StandardCharsets.UTF_8);
    }
}

`PostgresLab.java` (camada 3): operação genérica de inserção ou atualização montada a partir do esquema.

java
@Component
public class PostgresLab {

    public record Linha(String uuid, Long id, String titulo, Long kafkaOffset, String syncOrigem, Long gravadoEm) {}

    private static final Logger log = LoggerFactory.getLogger(PostgresLab.class);
    private final JdbcTemplate jdbc;
    private final Map<String, String> upserts = new ConcurrentHashMap<>();

    public PostgresLab(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public Map<String, Linha> listar(Modulo m) {
        String sql = "SELECT id, uuid, " + m.campoTitulo() + " AS titulo, kafka_offset, sync_origem, pg_gravado_em FROM " + m.tabela();
        Map<String, Linha> out = new LinkedHashMap<>();
        jdbc.query(sql, rs -> {
            Timestamp ts = rs.getTimestamp("pg_gravado_em");
            out.put(rs.getString("uuid"), new Linha(rs.getString("uuid"), rs.getLong("id"),
                    rs.getString("titulo"), (Long) rs.getObject("kafka_offset"), rs.getString("sync_origem"),
                    ts != null ? ts.getTime() : null));
        });
        return out;
    }

    /** true = gravou; false = não deu (ex.: a escola referenciada ainda não está no PostgreSQL). */
    public boolean gravar(Modulo m, GenericRecord rec, int partition, long offset, long timestamp, String origem) {
        List<Object> args = new ArrayList<>();
        for (Schema.Field f : m.schema().getFields()) {
            Object v = rec.get(f.name());
            args.add(v instanceof CharSequence ? v.toString() : v);   // Avro entrega Utf8
        }
        args.add(partition);
        args.add(offset);
        args.add(Timestamp.from(Instant.ofEpochMilli(timestamp)));
        args.add(origem);
        try {
            jdbc.update(upserts.computeIfAbsent(m.nome(), k -> montarUpsert(m)), args.toArray());
            return true;
        } catch (DataIntegrityViolationException e) {
            log.warn("Não gravou {} {}: {}", m.nome(), rec.get("uuid"), e.getMostSpecificCause().getMessage());
            return false;
        }
    }

    // Nomes de tabela e coluna vêm do nosso schema, nunca de entrada do usuário.
    private String montarUpsert(Modulo m) {
        List<String> cols = new ArrayList<>(), vals = new ArrayList<>(), sets = new ArrayList<>();
        for (Schema.Field f : m.schema().getFields()) {
            Referencia ref = m.referencias().stream().filter(r -> r.campo().equals(f.name())).findFirst().orElse(null);
            String col = ref != null ? ref.coluna() : f.name();
            cols.add(col);
            vals.add(ref != null ? "(SELECT id FROM " + ref.tabelaRef() + " WHERE uuid = ?)" : "?");
            if (!f.name().equals("uuid")) sets.add(col + " = EXCLUDED." + col);
        }
        for (String meta : List.of("kafka_partition", "kafka_offset", "kafka_timestamp", "sync_origem")) {
            cols.add(meta); vals.add("?"); sets.add(meta + " = EXCLUDED." + meta);
        }
        return "INSERT INTO " + m.tabela() + " (" + String.join(", ", cols) + ") VALUES ("
                + String.join(", ", vals) + ") ON CONFLICT (uuid) DO UPDATE SET " + String.join(", ", sets);
    }
}

RegistroMemoria.java e RegistroLab.java

java
public class RegistroMemoria {
    public final String uuid;
    public final Modulo modulo;
    public final GenericRecord dado;
    public final long criadoEm = System.currentTimeMillis();
    public final long transferirEm;
    public volatile String estado = "NA_MEMORIA";    // NA_MEMORIA | TRANSFERINDO | ERRO
    public volatile String thread;
    public volatile Thread vt;
    public volatile boolean descartado;
    public volatile String erro;

    public RegistroMemoria(Modulo modulo, GenericRecord dado, long atrasoMs) {
        this.modulo = modulo; this.dado = dado; this.uuid = dado.get("uuid").toString();
        this.transferirEm = criadoEm + atrasoMs;
    }
}
java
public record RegistroLab(String uuid, String titulo, boolean naMemoria, boolean noKafka, boolean noPostgres,
        boolean desatualizado, String estado, String erro, Long criadoEm, Long transferirEm, String thread,
        Integer kafkaPartition, Long kafkaOffset, Long kafkaTimestamp, Long postgresId,
        String syncOrigem, Long gravadoPgEm) {}

LabService.java: o coração (camada 1 e a orquestração).

java
@Service
public class LabService {

    private final Map<String, RegistroMemoria> memoria = new ConcurrentHashMap<>();
    private final KafkaAvroLab kafka;
    private final PostgresLab postgres;
    private final long atrasoSegundos;

    public LabService(KafkaAvroLab kafka, PostgresLab postgres,
                      @Value("${app.lab.atraso-segundos}") long atrasoSegundos) {
        this.kafka = kafka; this.postgres = postgres; this.atrasoSegundos = atrasoSegundos;
    }

    public long atrasoSegundos() { return atrasoSegundos; }

    // ---- Camada 1: memória + virtual thread ----------------------------------------------------

    public String criar(Modulo m, Map<String, Object> dados) {
        RegistroMemoria r = new RegistroMemoria(m, converter(m, dados), atrasoSegundos * 1000);
        memoria.put(r.uuid, r);
        r.vt = Thread.ofVirtual().name("lab-" + m.nome() + "-" + r.uuid.substring(0, 8))
                .start(() -> transferir(r));
        return r.uuid;
    }

    private void transferir(RegistroMemoria r) {
        r.thread = Thread.currentThread().getName();
        try {
            Thread.sleep(Math.max(0, r.transferirEm - System.currentTimeMillis()));   // a virtual thread espera
        } catch (InterruptedException e) {
            // "Transferir agora": a interrupção só encurta a espera
        }
        if (r.descartado) return;                       // a memória foi limpa (simula uma queda)
        r.estado = "TRANSFERINDO";
        r.thread = Thread.currentThread().toString();   // VirtualThread[#id,nome]/runnable@ForkJoinPool-1-worker-N
        try {
            kafka.publicar(r.modulo, r.dado, r.thread, r.criadoEm);
            memoria.remove(r.uuid, r);                  // saiu da camada 1: agora só existe no Kafka
        } catch (Exception e) {
            r.estado = "ERRO";
            r.erro = e.getMessage();
        }
    }

    public boolean adiantar(String uuid) {
        RegistroMemoria r = memoria.get(uuid);
        if (r == null || r.vt == null || !"NA_MEMORIA".equals(r.estado)) return false;
        r.vt.interrupt();
        return true;
    }

    /** Simula a queda do app: o que ainda não chegou ao Kafka se perde. */
    public int limparMemoria() {
        int n = memoria.size();
        memoria.values().forEach(r -> { r.descartado = true; if (r.vt != null) r.vt.interrupt(); });
        memoria.clear();
        return n;
    }

    // ---- Camada 3: Kafka -> PostgreSQL (botão) -------------------------------------------------

    public Map<String, Integer> gravarNoPostgres(Modulo m) {
        Map<String, Linha> pg = postgres.listar(m);
        int ok = 0, ignorados = 0;
        for (MensagemLab k : kafka.lerUltimoDeCadaChave(m).values()) {
            Linha l = pg.get(k.key());
            if (l != null && l.kafkaOffset() != null && l.kafkaOffset() >= k.offset()) continue;   // já atualizado
            if (postgres.gravar(m, k.valor(), k.partition(), k.offset(), k.timestamp(), "APP")) ok++;
            else ignorados++;
        }
        return Map.of("importados", ok, "ignorados", ignorados);
    }

    // ---- Painel principal: as três camadas lado a lado -----------------------------------------

    public List<RegistroLab> listar(Modulo m) {
        Map<String, MensagemLab> k = kafka.lerUltimoDeCadaChave(m);
        Map<String, Linha> pg = postgres.listar(m);
        Map<String, RegistroMemoria> mem = new LinkedHashMap<>();
        memoria.values().stream().filter(r -> r.modulo == m).forEach(r -> mem.put(r.uuid, r));

        Set<String> todos = new LinkedHashSet<>(mem.keySet());
        todos.addAll(k.keySet());
        todos.addAll(pg.keySet());

        List<RegistroLab> out = new ArrayList<>();
        for (String uuid : todos) {
            RegistroMemoria r = mem.get(uuid);
            MensagemLab msg = k.get(uuid);
            Linha l = pg.get(uuid);

            boolean desatualizado = msg != null && l != null && (l.kafkaOffset() == null || l.kafkaOffset() < msg.offset());
            String estado = r != null ? r.estado
                    : l == null ? "NO_KAFKA"
                    : msg == null ? "SO_POSTGRES"
                    : desatualizado ? "DESATUALIZADO" : "NO_POSTGRES";
            Object t = r != null ? r.dado.get(m.campoTitulo()) : msg != null ? msg.valor().get(m.campoTitulo()) : null;

            out.add(new RegistroLab(uuid,
                    t != null ? t.toString() : l != null ? l.titulo() : null,
                    r != null, msg != null, l != null, desatualizado, estado, r != null ? r.erro : null,
                    r != null ? r.criadoEm : msg != null ? msg.criadoEm() : null,
                    r != null ? r.transferirEm : null,
                    r != null ? r.thread : msg != null ? msg.thread() : null,
                    msg != null ? msg.partition() : null, msg != null ? msg.offset() : null,
                    msg != null ? msg.timestamp() : null,
                    l != null ? l.id() : null, l != null ? l.syncOrigem() : null,
                    l != null ? l.gravadoEm() : null));
        }
        return out;
    }

    // ---- Validação contra o schema Avro --------------------------------------------------------

    private GenericRecord converter(Modulo m, Map<String, Object> dados) {
        Map<String, Object> d = new HashMap<>(dados);
        if (d.get("uuid") == null || d.get("uuid").toString().isBlank()) d.put("uuid", UUID.randomUUID().toString());

        GenericData.Record rec = new GenericData.Record(m.schema());
        for (Schema.Field f : m.schema().getFields()) {
            Object v = d.get(f.name());
            boolean vazio = v == null || (v instanceof String s && s.isBlank());
            boolean opcional = f.schema().getType() == Schema.Type.UNION
                    && f.schema().getTypes().stream().anyMatch(t -> t.getType() == Schema.Type.NULL);
            if (vazio) {
                if (!opcional) throw erro("Campo obrigatório: " + f.name());
                rec.put(f.name(), null);
                continue;
            }
            Schema t = f.schema().getType() == Schema.Type.UNION
                    ? f.schema().getTypes().stream().filter(x -> x.getType() != Schema.Type.NULL).findFirst().orElseThrow()
                    : f.schema();
            try {
                rec.put(f.name(), switch (t.getType()) {
                    case STRING -> v.toString();
                    case INT -> Integer.valueOf(v.toString());
                    case LONG -> Long.valueOf(v.toString());
                    case DOUBLE -> Double.valueOf(v.toString());
                    case BOOLEAN -> Boolean.valueOf(v.toString());
                    default -> throw erro("Tipo Avro sem suporte em " + f.name() + ": " + t.getType());
                });
            } catch (NumberFormatException e) {
                throw erro("Valor inválido em " + f.name());
            }
        }
        return rec;
    }

    private ResponseStatusException erro(String msg) { return new ResponseStatusException(HttpStatus.BAD_REQUEST, msg); }
}

No import, Linha é PostgresLab.Linha.

LabController.java

java
@RestController
@RequestMapping("/api/lab")
public class LabController {

    private final ModuloRegistry registry;
    private final LabService lab;
    private final SchemaRegistryLab schemaRegistry;

    public LabController(ModuloRegistry registry, LabService lab, SchemaRegistryLab schemaRegistry) {
        this.registry = registry; this.lab = lab; this.schemaRegistry = schemaRegistry;
    }

    @GetMapping("/modulos")
    public List<Map<String, Object>> modulos() {
        return registry.todos().stream().map(m -> {
            Map<String, Object> o = new LinkedHashMap<>();
            o.put("nome", m.nome());
            o.put("titulo", m.titulo());
            o.put("topico", m.topico());
            o.put("tabela", m.tabela());
            o.put("subject", m.subject());
            o.put("atrasoSegundos", lab.atrasoSegundos());
            o.put("schema", m.schema().toString(true));
            o.put("registry", schemaRegistry.info(m));
            return o;
        }).toList();
    }

    @PostMapping("/{modulo}")
    public ResponseEntity<Map<String, String>> criar(@PathVariable String modulo, @RequestBody Map<String, Object> dados) {
        return ResponseEntity.accepted().body(Map.of("uuid", lab.criar(registry.get(modulo), dados)));
    }

    @GetMapping("/{modulo}/registros")
    public List<RegistroLab> registros(@PathVariable String modulo) { return lab.listar(registry.get(modulo)); }

    @PostMapping("/{modulo}/gravar-postgres")
    public Map<String, Integer> gravar(@PathVariable String modulo) { return lab.gravarNoPostgres(registry.get(modulo)); }

    @PostMapping("/{modulo}/{uuid}/adiantar")
    public Map<String, Boolean> adiantar(@PathVariable String modulo, @PathVariable String uuid) {
        return Map.of("adiantado", lab.adiantar(uuid));
    }

    @DeleteMapping("/memoria")
    public Map<String, Integer> limpar() { return Map.of("removidos", lab.limparMemoria()); }
}
5. Interface web: KafkaRegistros.tsx se torna o painel principal

types.ts (RegistroKafka não é mais usado; StatusKafka permanece por ser usado na tela de Escolas)

ts
export interface ModuloLab {
  nome: string; titulo: string; topico: string; tabela: string; subject: string;
  atrasoSegundos: number; schema: string;
  registry: { registrado: boolean; id?: number; versao?: number; erro?: string };
}
export type EstadoLab = 'NA_MEMORIA' | 'TRANSFERINDO' | 'ERRO' | 'NO_KAFKA' | 'NO_POSTGRES' | 'DESATUALIZADO' | 'SO_POSTGRES';
export interface RegistroLab {
  uuid: string; titulo?: string; naMemoria: boolean; noKafka: boolean; noPostgres: boolean;
  desatualizado: boolean; estado: EstadoLab; erro?: string; criadoEm?: number; transferirEm?: number;
  thread?: string; kafkaPartition?: number; kafkaOffset?: number; kafkaTimestamp?: number;
  postgresId?: number; syncOrigem?: string | null; gravadoPgEm?: number;
}

services/api.ts

ts
export const getModulosLab = () => api.get<ModuloLab[]>('/lab/modulos');
export const getRegistrosLab = (m: string) => api.get<RegistroLab[]>(`/lab/${m}/registros`);
export const criarRegistroLab = (m: string, dados: Record<string, unknown>) => api.post<{ uuid: string }>(`/lab/${m}`, dados);
export const gravarPostgresLab = (m: string) => api.post<{ importados: number; ignorados: number }>(`/lab/${m}/gravar-postgres`);
export const adiantarLab = (m: string, uuid: string) => api.post<{ adiantado: boolean }>(`/lab/${m}/${uuid}/adiantar`);
export const limparMemoriaLab = () => api.delete<{ removidos: number }>('/lab/memoria');

Kafka Connect é opcional. Se usar os conectores `lab-escolas-jdbc-sink.json` ou
`lab-enderecos-jdbc-sink.json`, não use simultaneamente o botão "Gravar no PostgreSQL"
para os mesmos tópicos, pois ambos consumiriam os mesmos registros.

pages/KafkaRegistros.tsx

tsx
import { useEffect, useMemo, useState } from 'react';
import {
  makeStyles, tokens, Button, Badge, Spinner, Switch, TabList, Tab, MessageBar, MessageBarBody, Text,
  DataGrid, DataGridHeader, DataGridHeaderCell, DataGridBody, DataGridRow, DataGridCell,
  TableCellLayout, createTableColumn,
} from '@fluentui/react-components';
import { ArrowSync24Regular, Add24Regular, Delete24Regular, Database24Regular, Cloud24Regular, Flash24Regular,
         Warning24Regular, CheckmarkCircle20Regular, Dismiss20Regular, ArrowRight20Regular } from '@fluentui/react-icons';
import { getModulosLab, getRegistrosLab, criarRegistroLab, gravarPostgresLab, adiantarLab, limparMemoriaLab } from '../services/api';
import type { ModuloLab, RegistroLab, EstadoLab } from '../types';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/EmptyState';
import { KpiCard } from '../components/KpiCard';
import { cmpTexto, cmpNumero } from '../utils/tableSort';
import { mensagemDeErro } from '../utils/erroApi';

const useStyles = makeStyles({
  page: { padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' },
  kpiGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' },
  schemaBox: { display: 'flex', flexDirection: 'column', gap: '8px', padding: '12px 14px', backgroundColor: tokens.colorNeutralBackground2, borderRadius: tokens.borderRadiusMedium },
  linha: { display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'center' },
  codigo: { margin: 0, padding: '12px', fontFamily: 'Consolas, monospace', fontSize: '12px', whiteSpace: 'pre-wrap', backgroundColor: tokens.colorNeutralBackground1, border: `1px solid ${tokens.colorNeutralStroke2}`, borderRadius: tokens.borderRadiusMedium },
  tableWrap: { border: `1px solid ${tokens.colorNeutralStroke1}`, borderRadius: tokens.borderRadiusMedium, overflow: 'auto' },
  mono: { fontFamily: 'Consolas, monospace', fontSize: '11px', wordBreak: 'break-all' },
});

// Um exemplo por módulo; os próximos módulos entram aqui
const EXEMPLOS: Record<string, () => Record<string, unknown>> = {
  escolas: () => ({ nome: `Escola Lab ${new Date().toLocaleTimeString('pt-BR')}`, tipo: 'Estadual', telefone: '11999990000', email: 'lab@edu.org' }),
};

const ESTADO: Record<EstadoLab, { texto: string; cor: 'warning' | 'brand' | 'danger' | 'informative' | 'success' | 'subtle' }> = {
  NA_MEMORIA:    { texto: 'Na memória',               cor: 'warning' },
  TRANSFERINDO:  { texto: 'Transferindo',             cor: 'brand' },
  ERRO:          { texto: 'Erro',                     cor: 'danger' },
  NO_KAFKA:      { texto: 'No Kafka',                 cor: 'informative' },
  NO_POSTGRES:   { texto: 'No PostgreSQL',            cor: 'success' },
  DESATUALIZADO: { texto: 'PostgreSQL desatualizado', cor: 'danger' },
  SO_POSTGRES:   { texto: 'Só no PostgreSQL (legado)', cor: 'subtle' },
};

const Local = ({ ok, nome, aviso }: { ok: boolean; nome: string; aviso?: boolean }) => (
  <Badge appearance={ok ? 'filled' : 'outline'} color={aviso ? 'warning' : ok ? 'success' : 'subtle'}
    icon={ok ? <CheckmarkCircle20Regular /> : <Dismiss20Regular />}
    aria-label={`${nome}: ${aviso ? 'desatualizado' : ok ? 'sim' : 'não'}`}>
    {aviso ? 'Desatualizado' : ok ? 'Sim' : 'Não'}
  </Badge>
);

const hora = (t?: number) => (t ? new Date(t).toLocaleTimeString('pt-BR') : '—');

export default function KafkaRegistros() {
  const s = useStyles();
  const [modulos, setModulos] = useState<ModuloLab[]>([]);
  const [modulo, setModulo] = useState('escolas');
  const [dados, setDados] = useState<RegistroLab[]>([]);
  const [loading, setLoading] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [auto, setAuto] = useState(true);
  const [agora, setAgora] = useState(Date.now());
  const [erro, setErro] = useState('');
  const [msg, setMsg] = useState('');

  const carregar = (m = modulo) =>
    getRegistrosLab(m).then(r => setDados(r.data))
      .catch(e => setErro(mensagemDeErro(e, 'ler os registros')))
      .finally(() => setLoading(false));

  useEffect(() => { getModulosLab().then(r => setModulos(r.data)).catch(e => setErro(mensagemDeErro(e, 'ler os módulos'))); }, []);
  useEffect(() => { setLoading(true); setDados([]); carregar(modulo); }, [modulo]);
  useEffect(() => { const t = setInterval(() => setAgora(Date.now()), 1000); return () => clearInterval(t); }, []);
  useEffect(() => {
    if (!auto) return;
    const t = setInterval(() => carregar(), 5000);
    return () => clearInterval(t);
  }, [auto, modulo]);

  const acao = async (nome: string, fn: () => Promise<string | void>) => {
    setOcupado(true); setErro(''); setMsg('');
    try { const m = await fn(); if (m) setMsg(m); await carregar(); }
    catch (e) { setErro(mensagemDeErro(e, nome)); }
    finally { setOcupado(false); }
  };

  const atual = modulos.find(m => m.nome === modulo);
  const c = (...e: EstadoLab[]) => dados.filter(d => e.includes(d.estado)).length;
  const pendentes = c('NO_KAFKA', 'DESATUALIZADO');
  const ordenados = useMemo(() => [...dados].sort((a, b) => (b.criadoEm ?? 0) - (a.criadoEm ?? 0)), [dados]);

  const columns = [
    createTableColumn<RegistroLab>({ columnId: 'estado', compare: (a, b) => cmpTexto(a.estado, b.estado),
      renderHeaderCell: () => 'Situação',
      renderCell: r => <TableCellLayout><Badge appearance="filled" color={ESTADO[r.estado].cor}>{ESTADO[r.estado].texto}</Badge>{r.erro ? ` ${r.erro}` : ''}</TableCellLayout> }),
    createTableColumn<RegistroLab>({ columnId: 'titulo', compare: (a, b) => cmpTexto(a.titulo, b.titulo),
      renderHeaderCell: () => 'Registro', renderCell: r => <TableCellLayout><b>{r.titulo ?? '—'}</b></TableCellLayout> }),
    createTableColumn<RegistroLab>({ columnId: 'mem', renderHeaderCell: () => 'Memória',
      renderCell: r => <TableCellLayout><Local ok={r.naMemoria} nome="Memória" /></TableCellLayout> }),
    createTableColumn<RegistroLab>({ columnId: 'kafka', renderHeaderCell: () => 'Kafka',
      renderCell: r => <TableCellLayout><Local ok={r.noKafka} nome="Kafka" /></TableCellLayout> }),
    createTableColumn<RegistroLab>({ columnId: 'pg', renderHeaderCell: () => 'PostgreSQL',
      renderCell: r => <TableCellLayout><Local ok={r.noPostgres} aviso={r.desatualizado} nome="PostgreSQL" /></TableCellLayout> }),
    createTableColumn<RegistroLab>({ columnId: 'falta', renderHeaderCell: () => 'Transfere em',
      renderCell: r => <TableCellLayout>{r.estado === 'NA_MEMORIA' && r.transferirEm ? `${Math.max(0, Math.ceil((r.transferirEm - agora) / 1000))} s` : '—'}</TableCellLayout> }),
    createTableColumn<RegistroLab>({ columnId: 'criado', compare: (a, b) => cmpNumero(a.criadoEm, b.criadoEm),
      renderHeaderCell: () => 'Criado', renderCell: r => <TableCellLayout>{hora(r.criadoEm)}</TableCellLayout> }),
    createTableColumn<RegistroLab>({ columnId: 'offset', compare: (a, b) => cmpNumero(a.kafkaOffset, b.kafkaOffset),
      renderHeaderCell: () => 'Kafka (partição / offset / hora)',
      renderCell: r => <TableCellLayout><span className={s.mono}>{r.kafkaOffset !== undefined ? `${r.kafkaPartition} / ${r.kafkaOffset} / ${hora(r.kafkaTimestamp)}` : '—'}</span></TableCellLayout> }),
    createTableColumn<RegistroLab>({ columnId: 'pgem', renderHeaderCell: () => 'No PostgreSQL em',
      renderCell: r => <TableCellLayout>{hora(r.gravadoPgEm)}</TableCellLayout> }),
    createTableColumn<RegistroLab>({ columnId: 'origem', renderHeaderCell: () => 'Gravado por',
      renderCell: r => <TableCellLayout>{r.syncOrigem ?? '—'}</TableCellLayout> }),
    createTableColumn<RegistroLab>({ columnId: 'thread', renderHeaderCell: () => 'Thread',
      renderCell: r => <TableCellLayout><span className={s.mono}>{r.thread ?? '—'}</span></TableCellLayout> }),
    createTableColumn<RegistroLab>({ columnId: 'acoes', renderHeaderCell: () => '',
      renderCell: r => <TableCellLayout>{r.estado === 'NA_MEMORIA' &&
        <Button size="small" icon={<ArrowRight20Regular />} disabled={ocupado} aria-label={`Transferir agora: ${r.titulo}`}
          onClick={() => acao('transferir agora', async () => { await adiantarLab(modulo, r.uuid); })}>Agora</Button>}</TableCellLayout> }),
  ];

  return (
    <div className={s.page}>
      <PageHeader icon={<Cloud24Regular />} title="Laboratório Kafka" subtitle="Memória → Kafka → PostgreSQL: a transferência de cada registro"
        actions={<>
          <Switch label="Atualizar sozinho" checked={auto} onChange={(_, d) => setAuto(d.checked)} />
          <Button icon={<ArrowSync24Regular />} appearance="outline" onClick={() => carregar()} disabled={ocupado}>Atualizar</Button>
          <Button icon={<Add24Regular />} appearance="primary" disabled={ocupado || !EXEMPLOS[modulo]}
            onClick={() => acao('criar o registro', async () => { await criarRegistroLab(modulo, EXEMPLOS[modulo]()); return 'Registro criado na memória.'; })}>Criar registro de teste</Button>
          <Button icon={<Database24Regular />} appearance="primary" disabled={ocupado || pendentes === 0}
            onClick={() => acao('gravar no PostgreSQL', async () => { const r = await gravarPostgresLab(modulo); return `${r.data.importados} gravado(s) no PostgreSQL, ${r.data.ignorados} ignorado(s).`; })}>
            {ocupado ? <Spinner size="tiny" /> : `Gravar no PostgreSQL (${pendentes})`}</Button>
          <Button icon={<Delete24Regular />} appearance="outline" disabled={ocupado || c('NA_MEMORIA', 'TRANSFERINDO', 'ERRO') === 0}
            onClick={() => acao('limpar a memória', async () => { const r = await limparMemoriaLab(); return `${r.data.removidos} registro(s) perdido(s) da memória.`; })}>Limpar memória</Button>
        </>} />

      <TabList selectedValue={modulo} onTabSelect={(_, d) => setModulo(String(d.value))}>
        {modulos.map(m => <Tab key={m.nome} value={m.nome}>{m.titulo}</Tab>)}
      </TabList>

      {erro && <MessageBar intent="error"><MessageBarBody>{erro}</MessageBarBody></MessageBar>}
      {msg && <MessageBar intent="success"><MessageBarBody>{msg}</MessageBarBody></MessageBar>}

      {atual && (
        <section className={s.schemaBox} aria-label="Schema Registry">
          <div className={s.linha}>
            <Text weight="semibold">Schema Registry</Text>
            <Badge appearance="filled" color={atual.registry.registrado ? 'success' : 'danger'}>
              {atual.registry.registrado ? `Registrado (id ${atual.registry.id}, versão ${atual.registry.versao})` : 'Não registrado'}
            </Badge>
            <Text>Assunto: <b>{atual.subject}</b></Text>
            <Text>Tópico: <b>{atual.topico}</b></Text>
            <Text>Tabela: <b>{atual.tabela}</b></Text>
            <Text>Espera na memória: <b>{atual.atrasoSegundos} s</b></Text>
          </div>
          {atual.registry.erro && <Text>{atual.registry.erro}</Text>}
          <details><summary>Ver o schema Avro</summary><pre className={s.codigo}>{atual.schema}</pre></details>
        </section>
      )}

      <section className={s.kpiGrid} aria-label="Resumo">
        <KpiCard icon={<Flash24Regular />} label="Na memória" value={c('NA_MEMORIA', 'TRANSFERINDO')} tone={c('NA_MEMORIA', 'TRANSFERINDO') > 0 ? 'warning' : 'neutral'} />
        <KpiCard icon={<Cloud24Regular />} label="Só no Kafka" value={c('NO_KAFKA')} tone={c('NO_KAFKA') > 0 ? 'warning' : 'neutral'} />
        <KpiCard icon={<Database24Regular />} label="No PostgreSQL" value={c('NO_POSTGRES')} tone={c('NO_POSTGRES') > 0 ? 'success' : 'neutral'} />
        <KpiCard icon={<Warning24Regular />} label="Desatualizados ou com erro" value={c('DESATUALIZADO', 'ERRO')} tone={c('DESATUALIZADO', 'ERRO') > 0 ? 'danger' : 'neutral'} />
      </section>

      {loading ? <Spinner label="Lendo memória, Kafka e PostgreSQL..." /> : (
        <div className={s.tableWrap}>
          <DataGrid aria-label="Registros por camada" items={ordenados} columns={columns} sortable resizableColumns>
            <DataGridHeader><DataGridRow>{({ renderHeaderCell }) => <DataGridHeaderCell>{renderHeaderCell()}</DataGridHeaderCell>}</DataGridRow></DataGridHeader>
            <DataGridBody<RegistroLab>>{({ item, rowId }) => <DataGridRow<RegistroLab> key={rowId}>{({ renderCell }) => <DataGridCell>{renderCell(item)}</DataGridCell>}</DataGridRow>}</DataGridBody>
          </DataGrid>
          {ordenados.length === 0 && <EmptyState message="Nenhum registro neste módulo." />}
        </div>
      )}
    </div>
  );
}

O Escolas.tsx não muda nesta fase: ele continua lendo e gravando diretamente no PostgreSQL. A tela de cadastro passa a gravar pelo laboratório na fase C. O painel cria registros de teste pelo botão, o que já permite testar o módulo Escolas pelo site.

6. Conector Kafka Connect (opcional, o cenário 2)

Registre-o só no experimento do Connect, para não disputar com o botão. O processo de trabalho já usa Avro como padrão, então basta apontar o Schema Registry:

lab-escolas-jdbc-sink.json

json
{
  "name": "lab-escolas-jdbc-sink",
  "config": {
    "connector.class": "io.confluent.connect.jdbc.JdbcSinkConnector",
    "tasks.max": "1",
    "topics": "lab-escolas",

    "connection.url": "jdbc:postgresql://postgres:5432/semeardb",
    "connection.user": "postgres",
    "connection.password": "postgres",

    "key.converter": "org.apache.kafka.connect.storage.StringConverter",
    "value.converter": "io.confluent.connect.avro.AvroConverter",
    "value.converter.schema.registry.url": "http://schema-registry:8081",

    "insert.mode": "upsert",
    "pk.mode": "record_value",
    "pk.fields": "uuid",
    "table.name.format": "escolas",
    "auto.create": "false",
    "auto.evolve": "false",

    "transforms": "meta",
    "transforms.meta.type": "org.apache.kafka.connect.transforms.InsertField$Value",
    "transforms.meta.partition.field": "kafka_partition",
    "transforms.meta.offset.field": "kafka_offset",
    "transforms.meta.timestamp.field": "kafka_timestamp",
    "transforms.meta.static.field": "sync_origem",
    "transforms.meta.static.value": "CONNECT"
  }
}
7. Roteiro de teste (módulo Escolas)

Para testar rápido, ponha app.lab.atraso-segundos=10 e depois volte para 60.

Inicie o Spring e abra `/kafka`. O painel mostra "Registrado (id N, versão 1)" e o identificador de assunto `lab-escolas-value`. Na interface Kafka UI, em Schema Registry, o mesmo identificador aparece.
Criar registro de teste. A linha entra como "Na memória", com a contagem regressiva em "Transfere em". A coluna Thread mostra o nome da virtual thread (lab-escolas-xxxxxxxx).
Aguarde a contagem chegar a zero. A situação passa a "No Kafka", a memória fica "Não", e a coluna Thread mostra a VirtualThread[...]/runnable@ForkJoinPool-1-worker-N que fez a transferência. O worker-N é a thread de plataforma emprestada.
Transferir agora em outro registro. É uma interrupção da virtual thread, que encurta a espera.
Gravar no PostgreSQL. Vira "No PostgreSQL", com origem APP e o horário de gravação preenchido pelo trigger.
Limpar memória com um registro ainda aguardando. Ele some e nunca chega ao Kafka, que é o custo de gravar primeiro na memória.
Connect: crie um registro, deixe ir ao Kafka, registre o conector, e ele vira CONNECT sozinho.
Evolução de esquemas (estudo do Schema Registry): acrescente ao `escola.avsc` o campo `{"name":"site","type":["null","string"],"default":null}` e reinicie. O painel passa à versão 2. Depois, tente um campo obrigatório sem valor padrão: o registro é rejeitado por incompatibilidade (a compatibilidade padrão é `BACKWARD`), e a mensagem aparece no painel.
O que vem depois
Fase B: Endereço e Curso entram como arquivos `.avsc` e mais uma linha no `ModuloRegistry`, com `Referencia("escola_uuid", "escolaid", "escolas")`. A operação de inserção ou atualização já resolve o `escolaid` por subconsulta. Se a escola ainda não estiver no PostgreSQL, o registro fica "ignorado" até ela chegar. Para o Connect, vale o gatilho que já montamos para endereços.
Fase C: as telas de cadastro (Escolas.tsx e as outras) passam a gravar por criarRegistroLab, e o wizard usa o uuid no passo 2.
Cuidados
Os 54 registros antigos de Escolas aparecem como "Só no PostgreSQL (legado)", porque nunca passaram pelo tópico novo. Isso é correto. Se quiser trazê-los para o Kafka, dá para criar um "republicar" genérico depois.
A memória se perde ao reiniciar o Spring. É de propósito, é o ponto de estudo. Cuidado ao reiniciar com registros aguardando.
Dependências: se o Maven reclamar de conflito entre o kafka-clients do Spring Boot e o da Confluent, me mande a mensagem. Costuma resolver, mas a combinação depende da sua versão do Spring Boot.
Se o painel mostrar "Não registrado", o Schema Registry não está acessível em localhost:8081. Confira com curl.exe http://localhost:8081/subjects.

um funil de escrita. Todo cadastro entra por um único ponto (o módulo lab), cada registro passa pelas camadas em sequência e só no fim chega ao PostgreSQL. Chamar de fila funciona, com três ajustes.

A "fila" de verdade é o Kafka. A memória com a espera de 60 s é uma sala de espera antes dele. O Kafka é o intermediário durável entre quem grava e quem consome, o mesmo papel de um message queue.
O Kafka é um log, não uma fila clássica (como RabbitMQ ou JMS). A mensagem não some quando alguém a consome. Ela fica no tópico, e cada consumidor guarda o seu offset. Por isso o botão e o Connect conseguem ler a mesma mensagem, e dá para reler o tópico do início. Esse contraste com o message queue antigo é um bom ponto de estudo.
O funil ainda não é total. Hoje só o módulo lab grava pelo funil. As telas de cadastro continuam gravando direto no PostgreSQL pelos controllers atuais, até a fase C. Depois dela, todas as classes passam pelo funil, e o PostgreSQL só recebe o que vem do Kafka.

O acompanhamento já existe de forma simples: a página KafkaRegistros é o painel do fluxo. Um módulo de monitoramento dedicado pode vir depois, com o que o painel ainda não mostra: atraso do consumidor (lag), mensagens por partição, tempo médio em cada camada e registros parados. A estrutura atual já fornece os dados (posições, horários e threads), então o monitor seria uma camada de consulta sobre o que já está disponível.
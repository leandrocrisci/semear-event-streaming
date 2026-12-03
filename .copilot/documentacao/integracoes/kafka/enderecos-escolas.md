Obrigado pela estrutura. Duas conclusões:

O ENUM não é problema. No seu banco tipo_localizacao é varchar(10) com CHECK, que funciona igual com @Enumerated(STRING). O columnDefinition = "ENUM(...)" só importa se o Hibernate criar a tabela do zero num banco novo. Se quiser evitar surpresa, troque por length = 10 e apague o columnDefinition.
Seu banco é o semeardb. Nos meus comandos anteriores eu usei -d escolas. Daqui em diante use -d semeardb. O conector das escolas já grava nele, porque a página mostra CONNECT.
O problema da fase 2

escolaid é NOT NULL com FK para escolas(id), e o Connect não sabe consultar outra tabela. A solução é a mensagem levar escola_uuid e um trigger no PostgreSQL descobrir o escolaid. O trigger roda antes da checagem de NOT NULL, então o INSERT do conector passa.

1. Migração (migracao-enderecos.sql)
sql
ALTER TABLE enderecosescolas ADD COLUMN IF NOT EXISTS uuid varchar(36);
UPDATE enderecosescolas SET uuid = gen_random_uuid()::text WHERE uuid IS NULL;
ALTER TABLE enderecosescolas ALTER COLUMN uuid SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_enderecosescolas_uuid ON enderecosescolas(uuid);

ALTER TABLE enderecosescolas ADD COLUMN IF NOT EXISTS escola_uuid      varchar(36);
ALTER TABLE enderecosescolas ADD COLUMN IF NOT EXISTS sync_origem      varchar(20);
ALTER TABLE enderecosescolas ADD COLUMN IF NOT EXISTS kafka_partition  integer;
ALTER TABLE enderecosescolas ADD COLUMN IF NOT EXISTS kafka_offset     bigint;
ALTER TABLE enderecosescolas ADD COLUMN IF NOT EXISTS kafka_timestamp  timestamp;

UPDATE enderecosescolas e SET escola_uuid = s.uuid FROM escolas s WHERE s.id = e.escolaid;

CREATE OR REPLACE FUNCTION fn_endereco_resolver_escola() RETURNS trigger AS $$
BEGIN
  IF NEW.escola_uuid IS NOT NULL THEN
    SELECT id INTO NEW.escolaid FROM escolas WHERE uuid = NEW.escola_uuid;
    IF NEW.escolaid IS NULL THEN
      RAISE EXCEPTION 'Escola % ainda não existe no PostgreSQL', NEW.escola_uuid;
    END IF;
  ELSIF NEW.escolaid IS NOT NULL THEN
    SELECT uuid INTO NEW.escola_uuid FROM escolas WHERE id = NEW.escolaid;
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_endereco_resolver_escola ON enderecosescolas;
CREATE TRIGGER trg_endereco_resolver_escola
  BEFORE INSERT OR UPDATE ON enderecosescolas
  FOR EACH ROW EXECUTE FUNCTION fn_endereco_resolver_escola();
powershell
Get-Content .\migracao-enderecos.sql | docker exec -i PostgreSQL psql -U postgres -d semeardb
docker exec PostgreSQL psql -U postgres -d semeardb -c "select count(*) from enderecosescolas where escola_uuid is null;"

O resultado esperado é 0.

O trigger também cobre o caminho do Spring: se alguém grava só com escolaid, ele preenche o escola_uuid.

2. Servidor

application.properties

properties
app.kafka.topic-enderecos=enderecos-escolas

EnderecoEscola.java (campos novos, com getters e setters)

java
@Column(nullable = false, unique = true, updatable = false, length = 36)
private String uuid = java.util.UUID.randomUUID().toString();

// preenchido pelo trigger: só leitura para o Hibernate
@Column(name = "escola_uuid", length = 36, insertable = false, updatable = false)
private String escolaUuid;

@Column(name = "sync_origem", length = 20)
private String syncOrigem;

@Column(name = "kafka_partition")
private Integer kafkaPartition;

@Column(name = "kafka_offset")
private Long kafkaOffset;

@Column(name = "kafka_timestamp")
private java.time.LocalDateTime kafkaTimestamp;

Para escolaUuid, crie só o getter.

EnderecoEscolaRepository.java

java
Optional<EnderecoEscola> findByUuid(String uuid);

dto/EnderecoKafkaRequest.java

java
public record EnderecoKafkaRequest(
    String uuid,                       // vazio = novo; preenchido = atualização
    @NotBlank String escolaUuid,
    @NotBlank String logradouro, String numero, String bairro,
    @NotBlank String cidade, @NotBlank @Size(min = 2, max = 2) String estado,
    String cep, String tipoLocalizacao,
    BigDecimal latitude, BigDecimal longitude, String formattedAddress) {}

kafka/MensagemKafka.java e kafka/KafkaTopicoReader.java: é o leitor das escolas, só que genérico (recebe o tópico). Deixei separado para não mexer no que já funciona.

java
public record MensagemKafka(String key, JsonNode payload, int partition, long offset, long timestamp) {}
java
@Service
public class KafkaTopicoReader {

    private final String bootstrap;
    private final ObjectMapper om = new ObjectMapper();

    public KafkaTopicoReader(@Value("${spring.kafka.bootstrap-servers}") String bootstrap) {
        this.bootstrap = bootstrap;
    }

    public Map<String, MensagemKafka> lerUltimoDeCadaChave(String topic) {
        Properties p = new Properties();
        p.put(ConsumerConfig.BOOTSTRAP_SERVERS_CONFIG, bootstrap);
        p.put(ConsumerConfig.KEY_DESERIALIZER_CLASS_CONFIG, StringDeserializer.class.getName());
        p.put(ConsumerConfig.VALUE_DESERIALIZER_CLASS_CONFIG, StringDeserializer.class.getName());
        p.put(ConsumerConfig.ENABLE_AUTO_COMMIT_CONFIG, "false");

        Map<String, MensagemKafka> ultimo = new LinkedHashMap<>();
        try (KafkaConsumer<String, String> c = new KafkaConsumer<>(p)) {
            var infos = c.partitionsFor(topic);
            if (infos == null) return ultimo;
            List<TopicPartition> parts = infos.stream()
                    .map(i -> new TopicPartition(topic, i.partition())).toList();
            c.assign(parts);
            c.seekToBeginning(parts);
            Map<TopicPartition, Long> fim = c.endOffsets(parts);

            while (parts.stream().anyMatch(tp -> c.position(tp) < fim.get(tp))) {
                for (ConsumerRecord<String, String> r : c.poll(Duration.ofMillis(500))) {
                    if (r.value() == null) { ultimo.remove(r.key()); continue; }
                    ultimo.put(r.key(), new MensagemKafka(r.key(),
                            om.readTree(r.value()).path("payload"),
                            r.partition(), r.offset(), r.timestamp()));
                }
            }
        } catch (Exception e) {
            throw new RuntimeException("Falha ao ler o Kafka: " + e.getMessage(), e);
        }
        return ultimo;
    }
}

kafka/KafkaEnderecoProducer.java

java
@Service
public class KafkaEnderecoProducer {

    private static final String SCHEMA = """
        {"type":"struct","name":"endereco_escola","optional":false,"fields":[
          {"field":"uuid","type":"string","optional":false},
          {"field":"escola_uuid","type":"string","optional":false},
          {"field":"logradouro","type":"string","optional":false},
          {"field":"numero","type":"string","optional":true},
          {"field":"bairro","type":"string","optional":true},
          {"field":"cidade","type":"string","optional":false},
          {"field":"estado","type":"string","optional":false},
          {"field":"cep","type":"string","optional":true},
          {"field":"tipo_localizacao","type":"string","optional":false},
          {"field":"latitude","type":"double","optional":true},
          {"field":"longitude","type":"double","optional":true},
          {"field":"formatted_address","type":"string","optional":true}]}""";

    private final KafkaTemplate<String, String> template;
    private final ObjectMapper om = new ObjectMapper();
    private final String topic;

    public KafkaEnderecoProducer(KafkaTemplate<String, String> template,
                                 @Value("${app.kafka.topic-enderecos}") String topic) {
        this.template = template;
        this.topic = topic;
    }

    @Bean
    NewTopic topicoEnderecos() { return TopicBuilder.name(topic).partitions(3).replicas(1).build(); }

    public void publicar(String uuid, EnderecoKafkaRequest r) {
        try {
            Double lat = r.latitude() == null ? null : r.latitude().doubleValue();
            Double lon = r.longitude() == null ? null : r.longitude().doubleValue();

            ObjectNode pl = om.createObjectNode();
            pl.put("uuid", uuid);
            pl.put("escola_uuid", r.escolaUuid());
            pl.put("logradouro", r.logradouro());
            pl.put("numero", r.numero());
            pl.put("bairro", r.bairro());
            pl.put("cidade", r.cidade());
            pl.put("estado", r.estado());
            pl.put("cep", r.cep());
            pl.put("tipo_localizacao", r.tipoLocalizacao() != null ? r.tipoLocalizacao() : "urbana");
            pl.put("latitude", lat);
            pl.put("longitude", lon);
            pl.put("formatted_address", r.formattedAddress());

            ObjectNode env = om.createObjectNode();
            env.set("schema", om.readTree(SCHEMA));
            env.set("payload", pl);
            template.send(topic, uuid, om.writeValueAsString(env)).get(5, TimeUnit.SECONDS);
        } catch (Exception ex) {
            throw new RuntimeException("Falha ao gravar no Kafka: " + ex.getMessage(), ex);
        }
    }
}

Latitude e longitude vão como double no JSON. O sink grava double em numeric(10,8) sem problema, e evita o formato de Decimal do Connect, que é binário.

service/KafkaEnderecoService.java: reaproveita o RegistroStatus, com nome = "Logradouro, nº" e tipo = "Cidade/UF", para o front servir aos dois.

java
@Service
public class KafkaEnderecoService {

    private final KafkaTopicoReader reader;
    private final KafkaEnderecoProducer producer;
    private final EnderecoEscolaRepository repo;
    private final EscolaRepository escolaRepo;
    private final String topic;

    public KafkaEnderecoService(KafkaTopicoReader reader, KafkaEnderecoProducer producer,
                                EnderecoEscolaRepository repo, EscolaRepository escolaRepo,
                                @Value("${app.kafka.topic-enderecos}") String topic) {
        this.reader = reader; this.producer = producer; this.repo = repo;
        this.escolaRepo = escolaRepo; this.topic = topic;
    }

    public String publicar(EnderecoKafkaRequest r) {
        String uuid = r.uuid() != null && !r.uuid().isBlank() ? r.uuid() : UUID.randomUUID().toString();
        producer.publicar(uuid, r);
        return uuid;
    }

    public int republicarDoPostgres() {
        int n = 0;
        for (EnderecoEscola e : repo.findAll()) {
            producer.publicar(e.getUuid(), new EnderecoKafkaRequest(e.getUuid(),
                    e.getEscola().getUuid(), e.getLogradouro(), e.getNumero(), e.getBairro(),
                    e.getCidade(), e.getEstado(), e.getCep(), e.getTipoLocalizacao().name(),
                    e.getLatitude(), e.getLongitude(), e.getFormattedAddress()));
            n++;
        }
        return n;
    }

    private String status(MensagemKafka m, EnderecoEscola db) {
        if (db == null) return "SOMENTE_KAFKA";
        return db.getKafkaOffset() != null && db.getKafkaOffset() >= m.offset()
                ? "SINCRONIZADO" : "DESATUALIZADO";
    }

    private String rotulo(String logradouro, String numero) {
        return numero == null || numero.isBlank() ? logradouro : logradouro + ", " + numero;
    }

    public List<RegistroStatus> listar() {
        Map<String, MensagemKafka> kafka = reader.lerUltimoDeCadaChave(topic);
        Map<String, EnderecoEscola> banco = repo.findAll().stream()
                .collect(Collectors.toMap(EnderecoEscola::getUuid, e -> e));
        List<RegistroStatus> out = new ArrayList<>();

        kafka.values().forEach(m -> {
            JsonNode pl = m.payload();
            EnderecoEscola db = banco.get(m.key());
            out.add(new RegistroStatus(m.key(),
                    rotulo(pl.path("logradouro").asText(null), pl.path("numero").asText(null)),
                    pl.path("cidade").asText("") + "/" + pl.path("estado").asText(""),
                    null, null, status(m, db), m.partition(), m.offset(), m.timestamp(),
                    db != null ? db.getId() : null, db != null ? db.getSyncOrigem() : null));
        });
        banco.values().stream().filter(e -> !kafka.containsKey(e.getUuid())).forEach(e ->
                out.add(new RegistroStatus(e.getUuid(), rotulo(e.getLogradouro(), e.getNumero()),
                        e.getCidade() + "/" + e.getEstado(), null, null, "SOMENTE_POSTGRES",
                        null, null, null, e.getId(), e.getSyncOrigem())));
        return out;
    }

    @Transactional
    public Map<String, Integer> importar() {
        int ok = 0, ignorados = 0;
        for (MensagemKafka m : reader.lerUltimoDeCadaChave(topic).values()) {
            EnderecoEscola db = repo.findByUuid(m.key()).orElse(null);
            if ("SINCRONIZADO".equals(status(m, db))) continue;

            JsonNode pl = m.payload();
            Escola escola = escolaRepo.findByUuid(pl.path("escola_uuid").asText(null)).orElse(null);
            if (escola == null) { ignorados++; continue; }          // escola ainda não importada
            if (db == null) {
                if (repo.findByEscolaId(escola.getId()).isPresent()) { ignorados++; continue; } // já tem outro endereço
                db = new EnderecoEscola();
                db.setUuid(m.key());
            }
            db.setEscola(escola);
            db.setLogradouro(pl.path("logradouro").asText(null));
            db.setNumero(pl.path("numero").asText(null));
            db.setBairro(pl.path("bairro").asText(null));
            db.setCidade(pl.path("cidade").asText(null));
            db.setEstado(pl.path("estado").asText(null));
            db.setCep(pl.path("cep").asText(null));
            db.setTipoLocalizacao(EnderecoEscola.TipoLocalizacao.valueOf(pl.path("tipo_localizacao").asText("urbana")));
            db.setLatitude(pl.hasNonNull("latitude") ? BigDecimal.valueOf(pl.get("latitude").asDouble()) : null);
            db.setLongitude(pl.hasNonNull("longitude") ? BigDecimal.valueOf(pl.get("longitude").asDouble()) : null);
            db.setFormattedAddress(pl.path("formatted_address").asText(null));
            db.setSyncOrigem("APP");
            db.setKafkaPartition(m.partition());
            db.setKafkaOffset(m.offset());
            db.setKafkaTimestamp(LocalDateTime.ofInstant(Instant.ofEpochMilli(m.timestamp()), ZoneId.systemDefault()));
            repo.save(db);
            ok++;
        }
        return Map.of("importados", ok, "ignorados", ignorados);
    }
}

controller/KafkaEnderecoController.java

java
@RestController
@RequestMapping("/api/kafka/enderecos")
public class KafkaEnderecoController {

    private final KafkaEnderecoService service;
    public KafkaEnderecoController(KafkaEnderecoService service) { this.service = service; }

    @PostMapping
    public ResponseEntity<Map<String, String>> publicar(@Valid @RequestBody EnderecoKafkaRequest r) {
        return ResponseEntity.accepted().body(Map.of("uuid", service.publicar(r)));
    }

    @GetMapping
    public List<RegistroStatus> listar() { return service.listar(); }

    @PostMapping("/importar")
    public Map<String, Integer> importar() { return service.importar(); }

    @PostMapping("/republicar")
    public Map<String, Integer> republicar() { return Map.of("publicados", service.republicarDoPostgres()); }
}
3. Interface web: uma aba "Endereços" na página /kafka

api.ts (troque as duas funções)

ts
type Entidade = 'escolas' | 'enderecos';
export const getRegistrosKafka = (ent: Entidade = 'escolas') =>
  api.get<RegistroKafka[]>(`/kafka/${ent}`);
export const importarKafka = (ent: Entidade = 'escolas') =>
  api.post<{ importados: number; ignorados?: number }>(
    ent === 'escolas' ? '/kafka/importar' : '/kafka/enderecos/importar');

KafkaRegistros.tsx (só estes trechos mudam)

tsx
import { TabList, Tab } from '@fluentui/react-components';   // junto do import do Fluent

const [entidade, setEntidade] = useState<'escolas' | 'enderecos'>('escolas');

const load = () => {
  setLoading(true); setErro('');
  getRegistrosKafka(entidade).then(r => setDados(r.data))
    .catch(e => setErro(mensagemDeErro(e, 'ler os registros do Kafka'))).finally(() => setLoading(false));
};
useEffect(load, [entidade]);

const importar = async () => {
  setImportando(true); setErro(''); setMsg('');
  try {
    const r = await importarKafka(entidade);
    setMsg(`${r.data.importados} registro(s) importado(s) para o PostgreSQL.` +
      (r.data.ignorados ? ` ${r.data.ignorados} aguardam a escola ser importada ou já têm outro endereço.` : ''));
    load();
  } catch (e) { setErro(mensagemDeErro(e, 'importar para o PostgreSQL')); }
  finally { setImportando(false); }
};

Nos cabeçalhos das colunas:

tsx
renderHeaderCell: () => entidade === 'escolas' ? 'Escola' : 'Endereço'
renderHeaderCell: () => entidade === 'escolas' ? 'Tipo' : 'Cidade/UF'

E, logo abaixo do PageHeader:

tsx
<TabList selectedValue={entidade} onTabSelect={(_, d) => setEntidade(d.value as 'escolas' | 'enderecos')}>
  <Tab value="escolas">Escolas</Tab>
  <Tab value="enderecos">Endereços</Tab>
</TabList>
4. Conector dos endereços

enderecos-jdbc-sink.json: a URL deve ser a mesma do conector das escolas, com o banco semeardb.

json
{
  "name": "enderecos-jdbc-sink",
  "config": {
    "connector.class": "io.confluent.connect.jdbc.JdbcSinkConnector",
    "tasks.max": "1",
    "topics": "enderecos-escolas",

    "connection.url": "jdbc:postgresql://postgres:5432/semeardb",
    "connection.user": "postgres",
    "connection.password": "postgres",

    "key.converter": "org.apache.kafka.connect.storage.StringConverter",
    "value.converter": "org.apache.kafka.connect.json.JsonConverter",
    "value.converter.schemas.enable": "true",

    "insert.mode": "upsert",
    "pk.mode": "record_value",
    "pk.fields": "uuid",
    "table.name.format": "enderecosescolas",
    "auto.create": "false",
    "auto.evolve": "false",

    "max.retries": "20",
    "retry.backoff.ms": "5000",

    "transforms": "meta",
    "transforms.meta.type": "org.apache.kafka.connect.transforms.InsertField$Value",
    "transforms.meta.partition.field": "kafka_partition",
    "transforms.meta.offset.field": "kafka_offset",
    "transforms.meta.timestamp.field": "kafka_timestamp",
    "transforms.meta.static.field": "sync_origem",
    "transforms.meta.static.value": "CONNECT"
  }
}

Aqui não usei DLQ, de propósito. Se o endereço chegar antes da escola, o trigger levanta erro. Com max.retries o conector tenta de novo por cerca de 100 segundos, o que dá tempo de a escola chegar. Se mandasse para a DLQ, a mensagem seria descartada e o endereço nunca entraria.

5. Roteiro de teste
Rode a migração, reinicie o Spring e abra /kafka.
Republique os endereços (reaproveite o $h do login):
powershell
Invoke-RestMethod -Method Post -Uri http://localhost:8090/api/kafka/enderecos/republicar -Headers $h
Na aba Endereços devem aparecer os registros como "PostgreSQL desatualizado". Clique em Importar e eles ficam com origem APP.
Registre o conector e confira:
powershell
curl.exe -X POST -H "Content-Type: application/json" --data "@enderecos-jdbc-sink.json" http://localhost:8083/connectors
curl.exe http://localhost:8083/connectors/enderecos-jdbc-sink/status
docker exec PostgreSQL psql -U postgres -d semeardb -c "select sync_origem, count(*) from enderecosescolas group by sync_origem;"

O esperado é CONNECT com o total de endereços.
5. Teste do trigger com escola nova: publique uma escola e um endereço dela pelo Kafka, com o conector das escolas pausado:

powershell
$e = Invoke-RestMethod -Method Post -Uri http://localhost:8090/api/kafka/escolas -Headers $h -ContentType "application/json" -Body '{"nome":"Escola Fase 2","tipo":"Estadual","telefone":"","email":"f2@edu.org"}'
$end = @{ escolaUuid = $e.uuid; logradouro = "Rua Teste"; numero = "10"; cidade = "São Paulo"; estado = "SP"; cep = "01000-000"; tipoLocalizacao = "urbana" } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri http://localhost:8090/api/kafka/enderecos -Headers $h -ContentType "application/json" -Body $end

Na aba Endereços, clique em Importar antes de importar a escola. Ele deve dizer "1 aguardam a escola". Importe a escola, depois os endereços de novo, e agora entra.

Cuidados
Uma escola só tem um endereço (o UNIQUE em escolaid). Se você publicar um endereço com uuid novo para uma escola que já tem outro, o botão ignora e o Connect falha na restrição. Para alterar um endereço, use o uuid existente no POST.
Excluir ainda não propaga, como nas escolas.

Se algum passo der erro, me mande a mensagem. No conector, o /status com o trace costuma apontar a coluna ou o trigger.
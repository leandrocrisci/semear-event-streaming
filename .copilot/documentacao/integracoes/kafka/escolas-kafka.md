Vou propor o desenho e o código para o Escola primeiro. O EnderecoEscola segue o mesmo padrão e pode ser a fase 2.

Desenho
React ──POST /api/kafka/escolas──► Spring ──► Kafka (tópico "escolas", chave = uuid)
                                                 │
                    Cenário 1: botão "Importar" ─┤► Spring (consumidor) ──gravação──► PostgreSQL
                    Cenário 2: Kafka Connect ────┘► JDBC Sink ─────────gravação───► PostgreSQL

Três decisões orientam o resto:

O registro ganha um uuid. Hoje o id nasce no PostgreSQL (IDENTITY), mas, ao gravar primeiro no Kafka, o registro ainda não tem id. O uuid é a chave da mensagem e da operação de inserção ou atualização nos dois cenários.
As duas formas de importar usam a mesma mensagem. É um JSON com envelope de esquema e conteúdo, exigido pelo JDBC Sink e também lido pelo importador do Spring. Assim, é possível comparar os dois cenários com os mesmos dados.
O campo de sincronização são 3 colunas novas na tabela: sync_origem (APP ou CONNECT), kafka_partition e kafka_offset. Com elas dá para saber se o registro está no Kafka, no PostgreSQL ou nos dois, e se o PostgreSQL está desatualizado (offset menor que o do Kafka).
1. Banco (rode antes de subir o Spring)

O ddl-auto=update falharia no NOT NULL com linhas existentes, então faça a migração manual:

sql
ALTER TABLE escolas ADD COLUMN IF NOT EXISTS uuid varchar(36);
UPDATE escolas SET uuid = gen_random_uuid()::text WHERE uuid IS NULL;
ALTER TABLE escolas ALTER COLUMN uuid SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_escolas_uuid ON escolas(uuid);

ALTER TABLE escolas ADD COLUMN IF NOT EXISTS sync_origem     varchar(20);
ALTER TABLE escolas ADD COLUMN IF NOT EXISTS kafka_partition integer;
ALTER TABLE escolas ADD COLUMN IF NOT EXISTS kafka_offset    bigint;
ALTER TABLE escolas ADD COLUMN IF NOT EXISTS kafka_timestamp timestamp;

O índice único é obrigatório, porque a operação de inserção ou atualização do Connect usa `ON CONFLICT (uuid)`.

2. Servidor (Spring)

pom.xml

xml
<dependency>
  <groupId>org.springframework.kafka</groupId>
  <artifactId>spring-kafka</artifactId>
</dependency>

application.properties

properties
spring.kafka.bootstrap-servers=localhost:9092
spring.kafka.producer.acks=all
app.kafka.topic-escolas=escolas

Se o Spring roda fora do Docker, o Kafka precisa anunciar um listener externo em localhost:9092. Já o Connect, dentro do Docker, usa o listener interno (ex.: kafka:29092).

Escola.java (campos novos, com getters e setters)

java
@Column(nullable = false, unique = true, updatable = false, length = 36)
private String uuid = java.util.UUID.randomUUID().toString();

@Column(name = "sync_origem", length = 20)
private String syncOrigem;            // null = só PostgreSQL | APP | CONNECT

@Column(name = "kafka_partition")
private Integer kafkaPartition;

@Column(name = "kafka_offset")
private Long kafkaOffset;

@Column(name = "kafka_timestamp")
private java.time.LocalDateTime kafkaTimestamp;

EscolaRepository.java

java
Optional<Escola> findByUuid(String uuid);

dto/RegistroKafka.java e dto/RegistroStatus.java

java
public record RegistroKafka(String uuid, String nome, String tipo, String telefone,
                            String email, int partition, long offset, long timestamp) {}

public record RegistroStatus(String uuid, String nome, String tipo, String telefone, String email,
                             String status, Integer kafkaPartition, Long kafkaOffset,
                             Long kafkaTimestamp, Long postgresId, String syncOrigem) {}

A situação pode ser: SOMENTE_KAFKA, SINCRONIZADO, DESATUALIZADO ou SOMENTE_POSTGRES.

kafka/KafkaEscolaProducer.java

java
@Service
public class KafkaEscolaProducer {

    private static final String SCHEMA = """
        {"type":"struct","name":"escola","optional":false,"fields":[
          {"field":"uuid","type":"string","optional":false},
          {"field":"nome","type":"string","optional":false},
          {"field":"tipo","type":"string","optional":false},
          {"field":"telefone","type":"string","optional":true},
          {"field":"email","type":"string","optional":true}]}""";

    private final KafkaTemplate<String, String> template;
    private final ObjectMapper om = new ObjectMapper();
    private final String topic;

    public KafkaEscolaProducer(KafkaTemplate<String, String> template,
                               @Value("${app.kafka.topic-escolas}") String topic) {
        this.template = template;
        this.topic = topic;
    }

    @Bean
    NewTopic topicoEscolas() { return TopicBuilder.name(topic).partitions(3).replicas(1).build(); }

    public String publicar(String uuid, Escola e) {
        try {
            ObjectNode payload = om.createObjectNode();
            payload.put("uuid", uuid);
            payload.put("nome", e.getNome());
            payload.put("tipo", e.getTipo());
            payload.put("telefone", e.getTelefone());   // null vira JSON null (campo optional)
            payload.put("email", e.getEmail());

            ObjectNode envelope = om.createObjectNode();
            envelope.set("schema", om.readTree(SCHEMA));
            envelope.set("payload", payload);

            template.send(topic, uuid, om.writeValueAsString(envelope)).get(5, TimeUnit.SECONDS);
            return uuid;
        } catch (Exception ex) {
            throw new RuntimeException("Falha ao gravar no Kafka: " + ex.getMessage(), ex);
        }
    }
}

O @Bean dentro de um @Service funciona, mas se preferir, mova o NewTopic para uma classe @Configuration.

`kafka/KafkaEscolaReader.java`: lê o tópico inteiro, sem grupo de consumidores nem confirmação de leitura, e mantém o último registro de cada uuid.

java
@Service
public class KafkaEscolaReader {

    private final String bootstrap;
    private final String topic;
    private final ObjectMapper om = new ObjectMapper();

    public KafkaEscolaReader(@Value("${spring.kafka.bootstrap-servers}") String bootstrap,
                             @Value("${app.kafka.topic-escolas}") String topic) {
        this.bootstrap = bootstrap;
        this.topic = topic;
    }

    public Map<String, RegistroKafka> lerUltimoDeCadaChave() {
        Properties p = new Properties();
        p.put(ConsumerConfig.BOOTSTRAP_SERVERS_CONFIG, bootstrap);
        p.put(ConsumerConfig.KEY_DESERIALIZER_CLASS_CONFIG, StringDeserializer.class.getName());
        p.put(ConsumerConfig.VALUE_DESERIALIZER_CLASS_CONFIG, StringDeserializer.class.getName());
        p.put(ConsumerConfig.ENABLE_AUTO_COMMIT_CONFIG, "false");

        Map<String, RegistroKafka> ultimo = new LinkedHashMap<>();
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
                    if (r.value() == null) { ultimo.remove(r.key()); continue; }   // tombstone
                    JsonNode pl = om.readTree(r.value()).path("payload");
                    ultimo.put(r.key(), new RegistroKafka(
                            r.key(), pl.path("nome").asText(null), pl.path("tipo").asText(null),
                            pl.path("telefone").asText(null), pl.path("email").asText(null),
                            r.partition(), r.offset(), r.timestamp()));
                }
            }
        } catch (Exception e) {
            throw new RuntimeException("Falha ao ler o Kafka: " + e.getMessage(), e);
        }
        return ultimo;
    }
}

service/KafkaEscolaService.java

java
@Service
public class KafkaEscolaService {

    private final KafkaEscolaReader reader;
    private final KafkaEscolaProducer producer;
    private final EscolaRepository repo;

    public KafkaEscolaService(KafkaEscolaReader reader, KafkaEscolaProducer producer, EscolaRepository repo) {
        this.reader = reader; this.producer = producer; this.repo = repo;
    }

    public String publicar(String uuid, Escola e) {
        return producer.publicar(uuid != null ? uuid : UUID.randomUUID().toString(), e);
    }

    private String status(RegistroKafka k, Escola db) {
        if (db == null) return "SOMENTE_KAFKA";
        boolean atual = db.getKafkaOffset() != null && db.getKafkaOffset() >= k.offset();
        return atual ? "SINCRONIZADO" : "DESATUALIZADO";
    }

    public List<RegistroStatus> listar() {
        Map<String, RegistroKafka> kafka = reader.lerUltimoDeCadaChave();
        Map<String, Escola> banco = repo.findAll().stream()
                .collect(Collectors.toMap(Escola::getUuid, e -> e));
        List<RegistroStatus> out = new ArrayList<>();

        kafka.values().forEach(k -> {
            Escola db = banco.get(k.uuid());
            out.add(new RegistroStatus(k.uuid(), k.nome(), k.tipo(), k.telefone(), k.email(),
                    status(k, db), k.partition(), k.offset(), k.timestamp(),
                    db != null ? db.getId() : null, db != null ? db.getSyncOrigem() : null));
        });
        banco.values().stream().filter(e -> !kafka.containsKey(e.getUuid())).forEach(e ->
                out.add(new RegistroStatus(e.getUuid(), e.getNome(), e.getTipo(), e.getTelefone(),
                        e.getEmail(), "SOMENTE_POSTGRES", null, null, null, e.getId(), e.getSyncOrigem())));
        return out;
    }

    @Transactional
    public int importar() {
        Map<String, RegistroKafka> kafka = reader.lerUltimoDeCadaChave();
        int n = 0;
        for (RegistroKafka k : kafka.values()) {
            Escola db = repo.findByUuid(k.uuid()).orElse(null);
            if ("SINCRONIZADO".equals(status(k, db))) continue;
            if (db == null) { db = new Escola(); db.setUuid(k.uuid()); }
            db.setNome(k.nome()); db.setTipo(k.tipo());
            db.setTelefone(k.telefone()); db.setEmail(k.email());
            db.setSyncOrigem("APP");
            db.setKafkaPartition(k.partition());
            db.setKafkaOffset(k.offset());
            db.setKafkaTimestamp(LocalDateTime.ofInstant(Instant.ofEpochMilli(k.timestamp()), ZoneId.systemDefault()));
            repo.save(db);
            n++;
        }
        return n;
    }
}

controller/KafkaEscolaController.java

java
@RestController
@RequestMapping("/api/kafka")
public class KafkaEscolaController {

    private final KafkaEscolaService service;
    public KafkaEscolaController(KafkaEscolaService service) { this.service = service; }

    @PostMapping("/escolas")
    public ResponseEntity<Map<String, String>> criar(@Valid @RequestBody Escola escola) {
        return ResponseEntity.accepted().body(Map.of("uuid", service.publicar(null, escola)));
    }

    @PutMapping("/escolas/{uuid}")
    public ResponseEntity<Map<String, String>> atualizar(@PathVariable String uuid, @Valid @RequestBody Escola escola) {
        return ResponseEntity.accepted().body(Map.of("uuid", service.publicar(uuid, escola)));
    }

    @GetMapping("/escolas")
    public List<RegistroStatus> listar() { return service.listar(); }

    @PostMapping("/importar")
    public Map<String, Integer> importar() { return Map.of("importados", service.importar()); }
}

Criei endpoints novos em /api/kafka em vez de alterar /api/escolas. Assim as telas atuais continuam funcionando. O wizard de 2 passos do Escolas.tsx depende do id retornado, que só existe depois da importação. Quando quiser migrar essa tela, ela passa a usar o uuid, e o endereço vira a fase 2.

3. Interface web

types.ts

ts
export type StatusKafka = 'SOMENTE_KAFKA' | 'SINCRONIZADO' | 'DESATUALIZADO' | 'SOMENTE_POSTGRES';

export interface RegistroKafka {
  uuid: string; nome: string; tipo: string; telefone?: string; email?: string;
  status: StatusKafka; kafkaPartition?: number; kafkaOffset?: number;
  kafkaTimestamp?: number; postgresId?: number; syncOrigem?: 'APP' | 'CONNECT' | null;
}
// em Escola, acrescente: uuid?: string; syncOrigem?: string | null; kafkaOffset?: number | null;

services/api.ts (ajuste ao nome da sua instância axios)

ts
export const getRegistrosKafka = () => api.get<RegistroKafka[]>('/kafka/escolas');
export const importarKafka     = () => api.post<{ importados: number }>('/kafka/importar');
export const publicarEscolaKafka = (e: Partial<Escola>) => api.post<{ uuid: string }>('/kafka/escolas', e);

components/StatusSync.tsx: o ícone vem sempre com texto, então a cor não é o único sinal. É o mesmo cuidado que você já tem no DevLogger.

tsx
import { Badge } from '@fluentui/react-components';
import { Cloud24Regular, CheckmarkCircle24Regular, ArrowSync24Regular, Database24Regular } from '@fluentui/react-icons';
import type { StatusKafka } from '../types';

const MAPA: Record<StatusKafka, { icon: JSX.Element; texto: string; cor: 'warning' | 'success' | 'danger' | 'informative' }> = {
  SOMENTE_KAFKA:    { icon: <Cloud24Regular />,            texto: 'Só no Kafka',            cor: 'warning' },
  SINCRONIZADO:     { icon: <CheckmarkCircle24Regular />,  texto: 'Kafka + PostgreSQL',     cor: 'success' },
  DESATUALIZADO:    { icon: <ArrowSync24Regular />,        texto: 'PostgreSQL desatualizado', cor: 'danger' },
  SOMENTE_POSTGRES: { icon: <Database24Regular />,         texto: 'Só no PostgreSQL',       cor: 'informative' },
};

export function StatusSync({ status }: { status: StatusKafka }) {
  const m = MAPA[status];
  return <Badge appearance="filled" color={m.cor} size="large" icon={m.icon} aria-label={`Localização: ${m.texto}`}>{m.texto}</Badge>;
}

pages/KafkaRegistros.tsx, baseada no DevLogger:

tsx
import { useEffect, useMemo, useState } from 'react';
import {
  makeStyles, tokens, Button, Select, Spinner, MessageBar, MessageBarBody,
  DataGrid, DataGridHeader, DataGridHeaderCell, DataGridBody, DataGridRow, DataGridCell,
  TableCellLayout, createTableColumn,
} from '@fluentui/react-components';
import { ArrowSync24Regular, ArrowDownload24Regular, Cloud24Regular, CheckmarkCircle24Regular,
         Database24Regular, Warning24Regular } from '@fluentui/react-icons';
import { getRegistrosKafka, importarKafka } from '../services/api';
import type { RegistroKafka, StatusKafka } from '../types';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/EmptyState';
import { KpiCard } from '../components/KpiCard';
import { StatusSync } from '../components/StatusSync';
import { cmpTexto, cmpNumero } from '../utils/tableSort';
import { mensagemDeErro } from '../utils/erroApi';

const useStyles = makeStyles({
  page: { padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' },
  kpiGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '16px' },
  filterBar: { display: 'flex', gap: '12px', alignItems: 'center', backgroundColor: tokens.colorNeutralBackground2, padding: '10px 14px', borderRadius: tokens.borderRadiusMedium },
  tableWrap: { border: `1px solid ${tokens.colorNeutralStroke1}`, borderRadius: tokens.borderRadiusMedium, overflow: 'auto' },
});

export default function KafkaRegistros() {
  const s = useStyles();
  const [dados, setDados] = useState<RegistroKafka[]>([]);
  const [loading, setLoading] = useState(true);
  const [importando, setImportando] = useState(false);
  const [erro, setErro] = useState('');
  const [msg, setMsg] = useState('');
  const [filtro, setFiltro] = useState<StatusKafka | 'all'>('all');

  const load = () => {
    setLoading(true); setErro('');
    getRegistrosKafka().then(r => setDados(r.data)).catch(e => setErro(mensagemDeErro(e, 'ler os registros do Kafka'))).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const cont = useMemo(() => {
    const c = (st: StatusKafka) => dados.filter(d => d.status === st).length;
    return { kafka: c('SOMENTE_KAFKA'), ok: c('SINCRONIZADO'), velho: c('DESATUALIZADO'), pg: c('SOMENTE_POSTGRES') };
  }, [dados]);
  const pendentes = cont.kafka + cont.velho;
  const filtrados = useMemo(() => dados.filter(d => filtro === 'all' || d.status === filtro), [dados, filtro]);

  const importar = async () => {
    setImportando(true); setErro(''); setMsg('');
    try { const r = await importarKafka(); setMsg(`${r.data.importados} registro(s) importado(s) para o PostgreSQL.`); load(); }
    catch (e) { setErro(mensagemDeErro(e, 'importar para o PostgreSQL')); }
    finally { setImportando(false); }
  };

  const columns = [
    createTableColumn<RegistroKafka>({ columnId: 'status', compare: (a, b) => cmpTexto(a.status, b.status),
      renderHeaderCell: () => 'Onde está', renderCell: r => <TableCellLayout><StatusSync status={r.status} /></TableCellLayout> }),
    createTableColumn<RegistroKafka>({ columnId: 'nome', compare: (a, b) => cmpTexto(a.nome, b.nome),
      renderHeaderCell: () => 'Escola', renderCell: r => <TableCellLayout><b>{r.nome}</b></TableCellLayout> }),
    createTableColumn<RegistroKafka>({ columnId: 'tipo', compare: (a, b) => cmpTexto(a.tipo, b.tipo),
      renderHeaderCell: () => 'Tipo', renderCell: r => <TableCellLayout>{r.tipo}</TableCellLayout> }),
    createTableColumn<RegistroKafka>({ columnId: 'offset', compare: (a, b) => cmpNumero(a.kafkaOffset, b.kafkaOffset),
      renderHeaderCell: () => 'Partição / Offset',
      renderCell: r => <TableCellLayout style={{ fontFamily: 'Consolas, monospace' }}>{r.kafkaOffset !== undefined ? `${r.kafkaPartition} / ${r.kafkaOffset}` : '—'}</TableCellLayout> }),
    createTableColumn<RegistroKafka>({ columnId: 'origem',
      renderHeaderCell: () => 'Importado por', renderCell: r => <TableCellLayout>{r.syncOrigem ?? '—'}</TableCellLayout> }),
    createTableColumn<RegistroKafka>({ columnId: 'hora', compare: (a, b) => cmpNumero(a.kafkaTimestamp, b.kafkaTimestamp),
      renderHeaderCell: () => 'Horário no Kafka',
      renderCell: r => <TableCellLayout>{r.kafkaTimestamp ? new Date(r.kafkaTimestamp).toLocaleString('pt-BR') : '—'}</TableCellLayout> }),
  ];

  return (
    <div className={s.page}>
      <PageHeader icon={<Cloud24Regular />} title="Registros no Kafka" subtitle="Tópico escolas: situação de cada registro em relação ao PostgreSQL"
        actions={<>
          <Button icon={<ArrowSync24Regular />} appearance="outline" onClick={load} disabled={loading}>Atualizar</Button>
          <Button icon={<ArrowDownload24Regular />} appearance="primary" onClick={importar} disabled={pendentes === 0 || importando}
            aria-label={`Importar ${pendentes} registros para o PostgreSQL`}>
            {importando ? <Spinner size="tiny" /> : `Importar para o PostgreSQL (${pendentes})`}
          </Button>
        </>} />

      {erro && <MessageBar intent="error"><MessageBarBody>{erro}</MessageBarBody></MessageBar>}
      {msg && <MessageBar intent="success"><MessageBarBody>{msg}</MessageBarBody></MessageBar>}

      <section className={s.kpiGrid} aria-label="Resumo">
        <KpiCard icon={<Cloud24Regular />} label="Só no Kafka" value={cont.kafka} tone={cont.kafka > 0 ? 'warning' : 'neutral'} />
        <KpiCard icon={<Warning24Regular />} label="PostgreSQL desatualizado" value={cont.velho} tone={cont.velho > 0 ? 'danger' : 'neutral'} />
        <KpiCard icon={<CheckmarkCircle24Regular />} label="Sincronizados" value={cont.ok} tone={cont.ok > 0 ? 'success' : 'neutral'} />
        <KpiCard icon={<Database24Regular />} label="Só no PostgreSQL" value={cont.pg} tone="neutral" />
      </section>

      <div className={s.filterBar}>
        <Select aria-label="Filtrar por situação" value={filtro} onChange={e => setFiltro(e.target.value as StatusKafka | 'all')}>
          <option value="all">Todas as situações</option>
          <option value="SOMENTE_KAFKA">Só no Kafka</option>
          <option value="DESATUALIZADO">PostgreSQL desatualizado</option>
          <option value="SINCRONIZADO">Sincronizados</option>
          <option value="SOMENTE_POSTGRES">Só no PostgreSQL</option>
        </Select>
      </div>

      {loading ? <Spinner label="Lendo o tópico do Kafka..." /> : (
        <div className={s.tableWrap}>
          <DataGrid aria-label="Registros do Kafka" items={filtrados} columns={columns} sortable resizableColumns>
            <DataGridHeader><DataGridRow>{({ renderHeaderCell }) => <DataGridHeaderCell>{renderHeaderCell()}</DataGridHeaderCell>}</DataGridRow></DataGridHeader>
            <DataGridBody<RegistroKafka>>{({ item, rowId }) => <DataGridRow<RegistroKafka> key={rowId}>{({ renderCell }) => <DataGridCell>{renderCell(item)}</DataGridCell>}</DataGridRow>}</DataGridBody>
          </DataGrid>
          {filtrados.length === 0 && <EmptyState message="Nenhum registro encontrado." />}
        </div>
      )}
    </div>
  );
}

Falta só registrar a rota (ex.: /kafka) e o item no menu.

Escolas.tsx: coluna com o mesmo ícone, vinda só do banco (sem consultar o Kafka):

tsx
createTableColumn<Escola>({
  columnId: 'sync', renderHeaderCell: () => 'Origem',
  renderCell: i => <TableCellLayout><StatusSync status={i.syncOrigem ? 'SINCRONIZADO' : 'SOMENTE_POSTGRES'} /></TableCellLayout>
}),

Aqui SINCRONIZADO significa que o registro veio do Kafka. Se o Kafka tiver uma versão mais nova, quem mostra o "desatualizado" é a página /kafka.

4. Cenário 2: Kafka Connect (JDBC Sink)

Pré-requisito: o worker do Connect precisa ter o plugin kafka-connect-jdbc e o driver PostgreSQL instalados. Se o Connect do seu lab ainda não os tem, instale com confluent-hub install confluentinc/kafka-connect-jdbc:latest e coloque o driver na pasta do plugin.

escolas-jdbc-sink.json

json
{
  "name": "escolas-jdbc-sink",
  "config": {
    "connector.class": "io.confluent.connect.jdbc.JdbcSinkConnector",
    "tasks.max": "1",
    "topics": "escolas",

    "connection.url": "jdbc:postgresql://postgres:5432/SEU_BANCO",
    "connection.user": "SEU_USUARIO",
    "connection.password": "SUA_SENHA",

    "key.converter": "org.apache.kafka.connect.storage.StringConverter",
    "value.converter": "org.apache.kafka.connect.json.JsonConverter",
    "value.converter.schemas.enable": "true",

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
bash
curl -X POST -H "Content-Type: application/json" \
     --data @escolas-jdbc-sink.json http://localhost:8083/connectors
curl http://localhost:8083/connectors/escolas-jdbc-sink/status

Pontos para estudar:

O SMT InsertField é o que preenche kafka_partition, kafka_offset, kafka_timestamp e sync_origem = CONNECT sem tocar no Spring. É assim que o PostgreSQL "sabe" de onde veio o registro.
O id não vem na mensagem, então o PostgreSQL gera. O uuid é a chave do ON CONFLICT.
Os campos da mensagem precisam existir como colunas (auto.evolve=false). Se um nome divergir, o conector entra em FAILED, e o motivo aparece em /status.
Para depurar, "errors.tolerance": "all" com "errors.deadletterqueue.topic.name": "escolas-dlq" manda as mensagens ruins para uma fila de erros.

Roteiro de teste:

Crie 3 escolas pelo POST /api/kafka/escolas. A página mostra "Só no Kafka".
Cenário 1: clique em Importar. Elas viram "Kafka + PostgreSQL", com origem APP.
Apague a tabela (TRUNCATE escolas) e registre o conector. Ele relê o tópico desde o início e preenche a tabela com origem CONNECT, sem clicar em nada.
Edite uma escola pelo PUT /api/kafka/escolas/{uuid} com o conector parado. A página mostra "PostgreSQL desatualizado". Religue o conector e o status volta a "Kafka + PostgreSQL".
Pontos de atenção
EnderecoEscola usa columnDefinition = "ENUM('urbana','rural')", que é sintaxe do MySQL. No PostgreSQL isso falha na criação da tabela. Se o projeto já roda assim aí, ótimo. Se não, troque por varchar(10), que com @Enumerated(STRING) funciona igual.
Exclusão não está coberta. No Kafka ela seria uma mensagem com valor null (tombstone). O leitor já ignora esses registros, mas o delete no PostgreSQL ainda não propaga. Dá para tratar na fase 2.
O `application.properties` e o arquivo Compose não estavam disponíveis no conteúdo analisado; por isso, foram considerados `localhost:9092` e um serviço chamado `postgres`. Ajuste conforme o laboratório atual.
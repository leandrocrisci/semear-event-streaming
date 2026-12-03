Um detalhe de conceito ajuda a montar o módulo: uma virtual thread não guarda registro. Ela é só uma forma barata de executar tarefas que ficam esperando (rede, Kafka, banco). A "memória" do seu desenho é uma estrutura comum, um ConcurrentHashMap, e a thread leva o dado dali para o Kafka.

Desenho
POST ─► 1) MEMÓRIA (ConcurrentHashMap) ─► 2) virtual thread ─► KAFKA (tópico "cursos")
                                                                  │
                    3) virtual thread (botão "Gravar no PostgreSQL") ─► PostgreSQL

A ordem memória → Kafka → PostgreSQL é possível, e é um bom ponto de estudo, porque ela tem um custo: se o Spring cair antes de a thread publicar, o registro some. No módulo de Escola era o contrário (Kafka primeiro, durável). A página mostra isso: um curso "Só na memória" é um curso em risco.

A página tem três colunas (Memória, Kafka, PostgreSQL) mais a thread que processou cada registro. Dá para executar o mesmo lote em threads virtuais ou em um pool de 8 threads de plataforma, com uma espera simulada (Thread.sleep) de I/O, e comparar o tempo total. É aí que a virtual thread aparece.

Pré-requisito: Java 21 ou mais novo (java -version). O isVirtual() e o newVirtualThreadPerTaskExecutor() precisam dele.

1. Banco

Confira antes o nome da coluna de carga horária (o Spring costuma criar carga_horaria):

powershell
docker exec PostgreSQL psql -U postgres -d semeardb -c "\d cursos"

migracao-cursos.sql

sql
ALTER TABLE cursos ADD COLUMN IF NOT EXISTS uuid varchar(36);
UPDATE cursos SET uuid = gen_random_uuid()::text WHERE uuid IS NULL;
ALTER TABLE cursos ALTER COLUMN uuid SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uk_cursos_uuid ON cursos(uuid);

ALTER TABLE cursos ADD COLUMN IF NOT EXISTS sync_origem     varchar(20);  -- THREAD_VIRTUAL | THREAD_PLATAFORMA
ALTER TABLE cursos ADD COLUMN IF NOT EXISTS kafka_partition integer;
ALTER TABLE cursos ADD COLUMN IF NOT EXISTS kafka_offset    bigint;
ALTER TABLE cursos ADD COLUMN IF NOT EXISTS kafka_timestamp timestamp;
powershell
Get-Content .\migracao-cursos.sql | docker exec -i PostgreSQL psql -U postgres -d semeardb
2. Servidor

application.properties

properties
app.kafka.topic-cursos=cursos
# Opcional, para o experimento 3 (Spring Boot 3.2+): as requisições do Tomcat também usam threads virtuais
# spring.threads.virtual.enabled=true

Curso.java (campos novos, com getters e setters)

java
@Column(nullable = false, unique = true, updatable = false, length = 36)
private String uuid = java.util.UUID.randomUUID().toString();

@Column(name = "sync_origem", length = 20)
private String syncOrigem;

@Column(name = "kafka_partition")
private Integer kafkaPartition;

@Column(name = "kafka_offset")
private Long kafkaOffset;

@Column(name = "kafka_timestamp")
private java.time.LocalDateTime kafkaTimestamp;

CursoRepository.java

java
Optional<Curso> findByUuid(String uuid);

virtual/CursoEvento.java: o registro que vive na memória.

java
public class CursoEvento {
    public final String uuid, escolaUuid, nome, descricao;
    public final Integer cargaHoraria;
    public final long criadoEm = System.currentTimeMillis();   // entrou na memória
    public volatile String estado = "EM_MEMORIA";              // EM_MEMORIA | PUBLICANDO | NO_KAFKA | ERRO
    public volatile Long publicadoEm;                          // confirmado pelo Kafka
    public volatile String thread;                             // thread que publicou
    public volatile Boolean threadVirtual;
    public volatile String erro;

    public CursoEvento(String uuid, String escolaUuid, String nome, String descricao, Integer cargaHoraria) {
        this.uuid = uuid; this.escolaUuid = escolaUuid; this.nome = nome;
        this.descricao = descricao; this.cargaHoraria = cargaHoraria;
    }
}

dto/CursoVirtualRequest.java e dto/CursoVirtualStatus.java

java
public record CursoVirtualRequest(@NotBlank String escolaUuid, @NotBlank String nome,
                                  String descricao, Integer cargaHoraria) {}

public record CursoVirtualStatus(String uuid, String nome, Integer cargaHoraria,
        boolean emMemoria, boolean noKafka, boolean noPostgres, boolean desatualizado,
        String estado, String erro, String thread, Boolean threadVirtual,
        Long criadoEm, Long publicadoEm,
        Integer kafkaPartition, Long kafkaOffset, Long postgresId, String syncOrigem) {}

kafka/KafkaCursoProducer.java

java
@Service
public class KafkaCursoProducer {

    private static final String SCHEMA = """
        {"type":"struct","name":"curso","optional":false,"fields":[
          {"field":"uuid","type":"string","optional":false},
          {"field":"escola_uuid","type":"string","optional":false},
          {"field":"nome","type":"string","optional":false},
          {"field":"descricao","type":"string","optional":true},
          {"field":"carga_horaria","type":"int32","optional":true}]}""";

    private final KafkaTemplate<String, String> template;
    private final ObjectMapper om = new ObjectMapper();
    private final String topic;

    public KafkaCursoProducer(KafkaTemplate<String, String> template,
                              @Value("${app.kafka.topic-cursos}") String topic) {
        this.template = template;
        this.topic = topic;
    }

    @Bean
    NewTopic topicoCursos() { return TopicBuilder.name(topic).partitions(3).replicas(1).build(); }

    public void publicar(CursoEvento ev) throws Exception {
        ObjectNode pl = om.createObjectNode();
        pl.put("uuid", ev.uuid);
        pl.put("escola_uuid", ev.escolaUuid);
        pl.put("nome", ev.nome);
        pl.put("descricao", ev.descricao);
        pl.put("carga_horaria", ev.cargaHoraria);

        ObjectNode env = om.createObjectNode();
        env.set("schema", om.readTree(SCHEMA));
        env.set("payload", pl);
        // get() BLOQUEIA a thread até o Kafka confirmar: é essa espera que a virtual thread torna barata
        template.send(topic, ev.uuid, om.writeValueAsString(env)).get(10, TimeUnit.SECONDS);
    }
}

service/CursoVirtualService.java

java
@Service
public class CursoVirtualService {

    private static final AtomicInteger SEQ = new AtomicInteger();

    // A "memória": o que a página chama de registros em memória
    private final Map<String, CursoEvento> memoria = new ConcurrentHashMap<>();

    private final ExecutorService virtuais = Executors.newVirtualThreadPerTaskExecutor();
    private final ExecutorService plataforma =
            Executors.newFixedThreadPool(8, r -> new Thread(r, "plataforma-" + SEQ.incrementAndGet()));

    private final KafkaCursoProducer producer;
    private final KafkaTopicoReader reader;
    private final CursoRepository cursoRepo;
    private final EscolaRepository escolaRepo;
    private final String topic;

    public CursoVirtualService(KafkaCursoProducer producer, KafkaTopicoReader reader,
                               CursoRepository cursoRepo, EscolaRepository escolaRepo,
                               @Value("${app.kafka.topic-cursos}") String topic) {
        this.producer = producer; this.reader = reader; this.cursoRepo = cursoRepo;
        this.escolaRepo = escolaRepo; this.topic = topic;
    }

    @PreDestroy
    void encerrar() { virtuais.shutdown(); plataforma.shutdown(); }

    private String modo(String m) { return "PLATAFORMA".equalsIgnoreCase(m) ? "PLATAFORMA" : "VIRTUAL"; }
    private ExecutorService executor(String m) { return "PLATAFORMA".equals(m) ? plataforma : virtuais; }

    // ---- 1) memória -> thread -> Kafka ----------------------------------------------------------

    public String enfileirar(CursoVirtualRequest r, String modo, long atrasoMs) {
        String m = modo(modo);
        CursoEvento ev = new CursoEvento(UUID.randomUUID().toString(), r.escolaUuid(),
                r.nome(), r.descricao(), r.cargaHoraria());
        memoria.put(ev.uuid, ev);                                   // primeiro na memória
        executor(m).submit(() -> publicar(ev, atrasoMs));           // depois a thread leva ao Kafka
        return ev.uuid;
    }

    public Map<String, Object> lote(String escolaUuid, int quantidade, String modo, long atrasoMs) {
        String m = modo(modo);
        int n = Math.min(Math.max(quantidade, 1), 2000);
        long t0 = System.nanoTime();
        List<Future<?>> tarefas = new ArrayList<>();
        for (int i = 1; i <= n; i++) {
            CursoEvento ev = new CursoEvento(UUID.randomUUID().toString(), escolaUuid,
                    "Curso " + m.toLowerCase() + " " + i, "Gerado para estudo de threads", 20 + i % 100);
            memoria.put(ev.uuid, ev);
            tarefas.add(executor(m).submit(() -> publicar(ev, atrasoMs)));
        }
        aguardar(tarefas);
        return Map.of("operacao", "lote", "modo", m, "quantidade", n, "atrasoMs", atrasoMs,
                "duracaoMs", (System.nanoTime() - t0) / 1_000_000);
    }

    private void publicar(CursoEvento ev, long atrasoMs) {
        Thread t = Thread.currentThread();
        ev.thread = t.toString();            // virtual: VirtualThread[#id]/runnable@ForkJoinPool-1-worker-N
        ev.threadVirtual = t.isVirtual();
        ev.estado = "PUBLICANDO";
        try {
            if (atrasoMs > 0) Thread.sleep(atrasoMs);   // simula espera de I/O
            producer.publicar(ev);
            ev.publicadoEm = System.currentTimeMillis();
            ev.estado = "NO_KAFKA";
        } catch (Exception e) {
            ev.estado = "ERRO";
            ev.erro = e.getMessage();
        }
    }

    // ---- 2) Kafka -> thread -> PostgreSQL -------------------------------------------------------

    public Map<String, Object> gravarNoPostgres(String modo, long atrasoMs) {
        String m = modo(modo);
        String origem = "PLATAFORMA".equals(m) ? "THREAD_PLATAFORMA" : "THREAD_VIRTUAL";
        AtomicInteger ok = new AtomicInteger(), ignorados = new AtomicInteger(), erros = new AtomicInteger();
        long t0 = System.nanoTime();
        List<Future<?>> tarefas = new ArrayList<>();

        for (MensagemKafka msg : reader.lerUltimoDeCadaChave(topic).values()) {
            tarefas.add(executor(m).submit(() -> {
                try {
                    if (atrasoMs > 0) Thread.sleep(atrasoMs);
                    if (gravar(msg, origem)) ok.incrementAndGet(); else ignorados.incrementAndGet();
                } catch (Exception e) { erros.incrementAndGet(); }
            }));
        }
        aguardar(tarefas);
        return Map.of("operacao", "postgres", "modo", m, "importados", ok.get(), "ignorados", ignorados.get(),
                "erros", erros.get(), "atrasoMs", atrasoMs, "duracaoMs", (System.nanoTime() - t0) / 1_000_000);
    }

    // Cada chamada ao repositório pega uma conexão do pool (Hikari) e devolve em seguida
    private boolean gravar(MensagemKafka msg, String origem) {
        Curso db = cursoRepo.findByUuid(msg.key()).orElse(null);
        if (db != null && db.getKafkaOffset() != null && db.getKafkaOffset() >= msg.offset()) return false;

        JsonNode pl = msg.payload();
        Escola escola = escolaRepo.findByUuid(pl.path("escola_uuid").asText(null)).orElse(null);
        if (escola == null) return false;

        if (db == null) { db = new Curso(); db.setUuid(msg.key()); }
        db.setEscola(escola);
        db.setNome(pl.path("nome").asText(null));
        db.setDescricao(pl.path("descricao").asText(null));
        db.setCargaHoraria(pl.hasNonNull("carga_horaria") ? pl.get("carga_horaria").asInt() : null);
        db.setSyncOrigem(origem);
        db.setKafkaPartition(msg.partition());
        db.setKafkaOffset(msg.offset());
        db.setKafkaTimestamp(LocalDateTime.ofInstant(Instant.ofEpochMilli(msg.timestamp()), ZoneId.systemDefault()));
        cursoRepo.save(db);
        return true;
    }

    // ---- 3) visão unificada e "queda" ------------------------------------------------------------

    public List<CursoVirtualStatus> listar() {
        Map<String, MensagemKafka> kafka = reader.lerUltimoDeCadaChave(topic);
        Map<String, Curso> banco = cursoRepo.findAll().stream()
                .collect(Collectors.toMap(Curso::getUuid, c -> c));
        Set<String> todos = new LinkedHashSet<>(memoria.keySet());
        todos.addAll(kafka.keySet());
        todos.addAll(banco.keySet());

        List<CursoVirtualStatus> out = new ArrayList<>();
        for (String uuid : todos) {
            CursoEvento ev = memoria.get(uuid);
            MensagemKafka k = kafka.get(uuid);
            Curso c = banco.get(uuid);
            JsonNode pl = k != null ? k.payload() : null;

            String nome = ev != null ? ev.nome : pl != null ? pl.path("nome").asText(null) : c.getNome();
            Integer carga = ev != null ? ev.cargaHoraria
                    : pl != null ? (pl.hasNonNull("carga_horaria") ? pl.get("carga_horaria").asInt() : null)
                    : c.getCargaHoraria();
            boolean desatualizado = k != null && c != null
                    && (c.getKafkaOffset() == null || c.getKafkaOffset() < k.offset());

            out.add(new CursoVirtualStatus(uuid, nome, carga, ev != null, k != null, c != null, desatualizado,
                    ev != null ? ev.estado : null, ev != null ? ev.erro : null,
                    ev != null ? ev.thread : null, ev != null ? ev.threadVirtual : null,
                    ev != null ? ev.criadoEm : null, ev != null ? ev.publicadoEm : null,
                    k != null ? k.partition() : null, k != null ? k.offset() : null,
                    c != null ? c.getId() : null, c != null ? c.getSyncOrigem() : null));
        }
        return out;
    }

    /** Simula a queda do app: o que só estava na memória se perde. */
    public int limparMemoria() {
        int n = memoria.size();
        memoria.clear();
        return n;
    }

    private void aguardar(List<Future<?>> tarefas) {
        for (Future<?> f : tarefas) {
            try { f.get(); } catch (Exception e) { throw new RuntimeException(e); }
        }
    }
}

O KafkaTopicoReader e o MensagemKafka são os que criamos na fase 2.

controller/CursoVirtualController.java

java
@RestController
@RequestMapping("/api/virtual")
public class CursoVirtualController {

    private final CursoVirtualService service;
    public CursoVirtualController(CursoVirtualService service) { this.service = service; }

    @PostMapping("/cursos")   // assíncrono: responde na hora, a thread publica depois
    public ResponseEntity<Map<String, String>> criar(@Valid @RequestBody CursoVirtualRequest r,
            @RequestParam(defaultValue = "VIRTUAL") String modo, @RequestParam(defaultValue = "0") long atrasoMs) {
        return ResponseEntity.accepted().body(Map.of("uuid", service.enfileirar(r, modo, atrasoMs)));
    }

    @PostMapping("/cursos/lote")   // espera terminar e devolve o tempo total
    public Map<String, Object> lote(@RequestParam String escolaUuid,
            @RequestParam(defaultValue = "100") int quantidade,
            @RequestParam(defaultValue = "VIRTUAL") String modo, @RequestParam(defaultValue = "0") long atrasoMs) {
        return service.lote(escolaUuid, quantidade, modo, atrasoMs);
    }

    @GetMapping("/cursos")
    public List<CursoVirtualStatus> listar() { return service.listar(); }

    @PostMapping("/importar")
    public Map<String, Object> importar(@RequestParam(defaultValue = "VIRTUAL") String modo,
            @RequestParam(defaultValue = "0") long atrasoMs) {
        return service.gravarNoPostgres(modo, atrasoMs);
    }

    @DeleteMapping("/memoria")
    public Map<String, Integer> limparMemoria() { return Map.of("removidos", service.limparMemoria()); }
}
3. Interface web

types.ts

ts
export type Modo = 'VIRTUAL' | 'PLATAFORMA';

export interface CursoVirtual {
  uuid: string; nome: string; cargaHoraria?: number;
  emMemoria: boolean; noKafka: boolean; noPostgres: boolean; desatualizado: boolean;
  estado?: string; erro?: string; thread?: string; threadVirtual?: boolean;
  criadoEm?: number; publicadoEm?: number;
  kafkaPartition?: number; kafkaOffset?: number; postgresId?: number; syncOrigem?: string | null;
}
export interface ResultadoVirtual {
  operacao: 'lote' | 'postgres'; modo: Modo; atrasoMs: number; duracaoMs: number;
  quantidade?: number; importados?: number; ignorados?: number; erros?: number;
}

services/api.ts

ts
export const getCursosVirtual = () => api.get<CursoVirtual[]>('/virtual/cursos');
export const criarCursoVirtual = (body: { escolaUuid: string; nome: string; descricao?: string; cargaHoraria?: number },
                                  modo: Modo, atrasoMs: number) =>
  api.post<{ uuid: string }>('/virtual/cursos', body, { params: { modo, atrasoMs } });
export const criarLoteVirtual = (escolaUuid: string, quantidade: number, modo: Modo, atrasoMs: number) =>
  api.post<ResultadoVirtual>('/virtual/cursos/lote', null, { params: { escolaUuid, quantidade, modo, atrasoMs } });
export const gravarPostgresVirtual = (modo: Modo, atrasoMs: number) =>
  api.post<ResultadoVirtual>('/virtual/importar', null, { params: { modo, atrasoMs } });
export const limparMemoriaVirtual = () => api.delete<{ removidos: number }>('/virtual/memoria');

pages/VirtualThreads.tsx

tsx
import { useEffect, useMemo, useState } from 'react';
import {
  makeStyles, tokens, Button, Field, Input, Select, Spinner, Badge, MessageBar, MessageBarBody,
  DataGrid, DataGridHeader, DataGridHeaderCell, DataGridBody, DataGridRow, DataGridCell,
  TableCellLayout, createTableColumn,
} from '@fluentui/react-components';
import { Flash24Regular, ArrowSync24Regular, Delete24Regular, Play24Regular, Cloud24Regular,
         Database24Regular, Warning24Regular, CheckmarkCircle20Regular, Dismiss20Regular } from '@fluentui/react-icons';
import { getCursosVirtual, getEscolas, criarCursoVirtual, criarLoteVirtual,
         gravarPostgresVirtual, limparMemoriaVirtual } from '../services/api';
import type { CursoVirtual, Escola, Modo, ResultadoVirtual } from '../types';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/EmptyState';
import { KpiCard } from '../components/KpiCard';
import { cmpTexto, cmpNumero } from '../utils/tableSort';
import { mensagemDeErro } from '../utils/erroApi';

const useStyles = makeStyles({
  page: { padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' },
  kpiGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '16px' },
  painel: { display: 'flex', gap: '12px', alignItems: 'flex-end', flexWrap: 'wrap', backgroundColor: tokens.colorNeutralBackground2, padding: '12px 14px', borderRadius: tokens.borderRadiusMedium },
  tableWrap: { border: `1px solid ${tokens.colorNeutralStroke1}`, borderRadius: tokens.borderRadiusMedium, overflow: 'auto' },
  mono: { fontFamily: 'Consolas, monospace', fontSize: '11px', wordBreak: 'break-all' },
});

// Ícone + texto: a cor não é o único sinal
const Local = ({ ok, nome, aviso }: { ok: boolean; nome: string; aviso?: boolean }) => (
  <Badge appearance={ok ? 'filled' : 'outline'} color={aviso ? 'warning' : ok ? 'success' : 'subtle'}
    icon={ok ? <CheckmarkCircle20Regular /> : <Dismiss20Regular />}
    aria-label={`${nome}: ${aviso ? 'desatualizado' : ok ? 'sim' : 'não'}`}>
    {aviso ? 'Desatualizado' : ok ? 'Sim' : 'Não'}
  </Badge>
);

export default function VirtualThreads() {
  const s = useStyles();
  const [dados, setDados] = useState<CursoVirtual[]>([]);
  const [escolas, setEscolas] = useState<Escola[]>([]);
  const [escolaUuid, setEscolaUuid] = useState('');
  const [modo, setModo] = useState<Modo>('VIRTUAL');
  const [quantidade, setQuantidade] = useState(200);
  const [atrasoMs, setAtrasoMs] = useState(200);
  const [loading, setLoading] = useState(true);
  const [rodando, setRodando] = useState('');
  const [erro, setErro] = useState('');
  const [resultado, setResultado] = useState<ResultadoVirtual | null>(null);
  const [aviso, setAviso] = useState('');

  const load = () =>
    getCursosVirtual().then(r => setDados(r.data))
      .catch(e => setErro(mensagemDeErro(e, 'ler os cursos')))
      .finally(() => setLoading(false));

  useEffect(() => {
    getEscolas().then(r => {
      setEscolas(r.data);
      const primeira = r.data.find(e => e.uuid);
      if (primeira?.uuid) setEscolaUuid(primeira.uuid);
    }).catch(e => setErro(mensagemDeErro(e, 'carregar as escolas')));
    load();
  }, []);

  const executar = async (nome: string, fn: () => Promise<unknown>) => {
    setRodando(nome); setErro(''); setAviso('');
    try { await fn(); await load(); }
    catch (e) { setErro(mensagemDeErro(e, nome)); }
    finally { setRodando(''); }
  };

  const lote = () => executar('criar o lote', async () => {
    setResultado(null);
    setResultado((await criarLoteVirtual(escolaUuid, quantidade, modo, atrasoMs)).data);
  });
  const postgres = () => executar('gravar no PostgreSQL', async () => {
    setResultado(null);
    setResultado((await gravarPostgresVirtual(modo, atrasoMs)).data);
  });
  const umAssincrono = () => executar('criar o curso', async () => {
    setResultado(null);
    await criarCursoVirtual({ escolaUuid, nome: `Curso assíncrono ${new Date().toLocaleTimeString('pt-BR')}`,
      descricao: 'Criado sem esperar o Kafka', cargaHoraria: 40 }, modo, atrasoMs);
    setAviso('Curso criado na memória. Atualize para ver a thread terminar (ou limpe a memória antes de ela terminar).');
  });
  const limpar = () => executar('limpar a memória', async () => {
    const r = await limparMemoriaVirtual();
    setAviso(`${r.data.removidos} registro(s) removido(s) da memória.`);
  });

  const cont = useMemo(() => ({
    memoria: dados.filter(d => d.emMemoria).length,
    soMemoria: dados.filter(d => d.emMemoria && !d.noKafka).length,
    kafka: dados.filter(d => d.noKafka).length,
    pg: dados.filter(d => d.noPostgres).length,
  }), [dados]);

  const visiveis = useMemo(
    () => [...dados].sort((a, b) => (b.criadoEm ?? 0) - (a.criadoEm ?? 0)).slice(0, 300), [dados]);

  const columns = [
    createTableColumn<CursoVirtual>({ columnId: 'mem', renderHeaderCell: () => 'Memória',
      renderCell: r => <TableCellLayout><Local ok={r.emMemoria} nome="Memória" /></TableCellLayout> }),
    createTableColumn<CursoVirtual>({ columnId: 'kafka', renderHeaderCell: () => 'Kafka',
      renderCell: r => <TableCellLayout><Local ok={r.noKafka} nome="Kafka" /></TableCellLayout> }),
    createTableColumn<CursoVirtual>({ columnId: 'pg', renderHeaderCell: () => 'PostgreSQL',
      renderCell: r => <TableCellLayout><Local ok={r.noPostgres} aviso={r.desatualizado} nome="PostgreSQL" /></TableCellLayout> }),
    createTableColumn<CursoVirtual>({ columnId: 'nome', compare: (a, b) => cmpTexto(a.nome, b.nome),
      renderHeaderCell: () => 'Curso',
      renderCell: r => <TableCellLayout><b>{r.nome}</b>{r.estado === 'ERRO' ? ` (erro: ${r.erro})` : ''}</TableCellLayout> }),
    createTableColumn<CursoVirtual>({ columnId: 'carga', compare: (a, b) => cmpNumero(a.cargaHoraria, b.cargaHoraria),
      renderHeaderCell: () => 'Carga (h)', renderCell: r => <TableCellLayout>{r.cargaHoraria ?? '—'}</TableCellLayout> }),
    createTableColumn<CursoVirtual>({ columnId: 'thread', renderHeaderCell: () => 'Thread que publicou',
      renderCell: r => <TableCellLayout><span className={s.mono}>{r.thread ?? '—'}</span></TableCellLayout> }),
    createTableColumn<CursoVirtual>({ columnId: 'lat',
      compare: (a, b) => cmpNumero((a.publicadoEm ?? 0) - (a.criadoEm ?? 0), (b.publicadoEm ?? 0) - (b.criadoEm ?? 0)),
      renderHeaderCell: () => 'Memória → Kafka',
      renderCell: r => <TableCellLayout>{r.publicadoEm && r.criadoEm ? `${r.publicadoEm - r.criadoEm} ms` : '—'}</TableCellLayout> }),
    createTableColumn<CursoVirtual>({ columnId: 'origem', renderHeaderCell: () => 'Gravado no PG por',
      renderCell: r => <TableCellLayout>{r.syncOrigem ?? '—'}</TableCellLayout> }),
  ];

  return (
    <div className={s.page}>
      <PageHeader icon={<Flash24Regular />} title="Cursos: Virtual Threads e Kafka"
        subtitle="Memória, Kafka e PostgreSQL lado a lado, com a thread que processou cada registro"
        actions={<>
          <Button icon={<ArrowSync24Regular />} appearance="outline" onClick={() => { setErro(''); load(); }} disabled={!!rodando}>Atualizar</Button>
          <Button icon={<Delete24Regular />} appearance="outline" onClick={limpar} disabled={!!rodando || cont.memoria === 0}>Limpar memória</Button>
        </>} />

      {erro && <MessageBar intent="error"><MessageBarBody>{erro}</MessageBarBody></MessageBar>}
      {aviso && <MessageBar intent="info"><MessageBarBody>{aviso}</MessageBarBody></MessageBar>}
      {resultado && (
        <MessageBar intent="success"><MessageBarBody>
          {resultado.operacao === 'lote'
            ? `Lote de ${resultado.quantidade} cursos em ${resultado.modo}, espera simulada de ${resultado.atrasoMs} ms: `
            : `Gravação no PostgreSQL em ${resultado.modo} (${resultado.importados} gravados, ${resultado.ignorados} ignorados, ${resultado.erros} erros): `}
          <b>tempo total {resultado.duracaoMs} ms</b>.
        </MessageBarBody></MessageBar>
      )}

      <section className={s.kpiGrid} aria-label="Resumo">
        <KpiCard icon={<Flash24Regular />} label="Na memória" value={cont.memoria} tone="neutral" />
        <KpiCard icon={<Warning24Regular />} label="Só na memória (em risco)" value={cont.soMemoria} tone={cont.soMemoria > 0 ? 'warning' : 'neutral'} />
        <KpiCard icon={<Cloud24Regular />} label="No Kafka" value={cont.kafka} tone={cont.kafka > 0 ? 'success' : 'neutral'} />
        <KpiCard icon={<Database24Regular />} label="No PostgreSQL" value={cont.pg} tone="neutral" />
      </section>

      <div className={s.painel}>
        <Field label="Escola do lote">
          <Select value={escolaUuid} onChange={e => setEscolaUuid(e.target.value)}>
            {escolas.filter(e => e.uuid).map(e => <option key={e.uuid} value={e.uuid}>{e.nome}</option>)}
          </Select>
        </Field>
        <Field label="Tipo de thread">
          <Select value={modo} onChange={e => setModo(e.target.value as Modo)}>
            <option value="VIRTUAL">Virtual (uma por tarefa)</option>
            <option value="PLATAFORMA">Plataforma (pool de 8)</option>
          </Select>
        </Field>
        <Field label="Quantidade">
          <Input type="number" value={String(quantidade)} onChange={(_, d) => setQuantidade(Number(d.value))} style={{ width: '110px' }} />
        </Field>
        <Field label="Espera simulada (ms)">
          <Input type="number" value={String(atrasoMs)} onChange={(_, d) => setAtrasoMs(Number(d.value))} style={{ width: '130px' }} />
        </Field>
        <Button appearance="primary" icon={<Play24Regular />} onClick={lote} disabled={!!rodando || !escolaUuid}>Criar lote → Kafka</Button>
        <Button appearance="outline" onClick={umAssincrono} disabled={!!rodando || !escolaUuid}>Criar 1 (assíncrono)</Button>
        <Button appearance="primary" icon={<Database24Regular />} onClick={postgres} disabled={!!rodando || cont.kafka === 0}>Gravar no PostgreSQL</Button>
        {rodando && <Spinner size="tiny" label={`Executando: ${rodando}...`} />}
      </div>

      {loading ? <Spinner label="Lendo memória, Kafka e PostgreSQL..." /> : (
        <div className={s.tableWrap}>
          <DataGrid aria-label="Cursos na memória, no Kafka e no PostgreSQL" items={visiveis} columns={columns} sortable resizableColumns>
            <DataGridHeader><DataGridRow>{({ renderHeaderCell }) => <DataGridHeaderCell>{renderHeaderCell()}</DataGridHeaderCell>}</DataGridRow></DataGridHeader>
            <DataGridBody<CursoVirtual>>{({ item, rowId }) => <DataGridRow<CursoVirtual> key={rowId}>{({ renderCell }) => <DataGridCell>{renderCell(item)}</DataGridCell>}</DataGridRow>}</DataGridBody>
          </DataGrid>
          {visiveis.length === 0 && <EmptyState message="Nenhum curso na memória, no Kafka ou no PostgreSQL." />}
        </div>
      )}
      {dados.length > 300 && <MessageBar><MessageBarBody>Mostrando os 300 mais recentes de {dados.length}.</MessageBarBody></MessageBar>}
    </div>
  );
}

Falta registrar a rota (ex.: /virtual-threads) e o item no menu. Em types.ts, a Escola precisa do campo uuid?: string, que já sugeri antes.

4. Experimentos para estudar
Virtual × plataforma. Com 200 cursos e espera de 200 ms, rode o lote em Plataforma e depois em Virtual. No pool de 8 threads, 200 tarefas de 200 ms vão em ondas: por volta de 5 segundos. Com threads virtuais, todas esperam ao mesmo tempo: bem menos de 1 segundo. Esses números são a expectativa pela conta, não uma medição minha. Meça aí e me conte. Na coluna Thread que publicou, o nome mostra VirtualThread[#..]/runnable@ForkJoinPool-1-worker-N. O worker-N é a thread de plataforma que está emprestada para a virtual naquele instante.
O gargalo muda de lugar. Clique em Gravar no PostgreSQL nos dois modos. Com virtual, você cria uma thread por registro, mas o pool de conexões do Hikari tem 10 por padrão (spring.datasource.hikari.maximum-pool-size). As threads ficam esperando uma conexão livre, e o ganho some. Virtual thread resolve esperar muita coisa ao mesmo tempo, mas não cria mais capacidade no banco.
Durabilidade. Use Criar 1 (assíncrono) com espera de 10000 ms. A linha aparece na hora com Memória "Sim" e Kafka "Não", e o card "Só na memória" sobe. Se clicar em Limpar memória (ou reiniciar o Spring) antes dos 10 segundos, o curso nunca chega ao Kafka. Compare com as escolas, que gravavam no Kafka primeiro.
Tomcat virtual. Ative spring.threads.virtual.enabled=true e reinicie. As requisições passam a rodar em threads virtuais. Dá para ver, com um log.info(Thread.currentThread().toString()) num controller.
Cuidados
Pinning: no Java 21, uma virtual thread que bloqueia dentro de um synchronized prende a thread de plataforma que a carrega. Alguns pontos do cliente Kafka e de drivers usam synchronized. Para ver se isso acontece no seu caso, rode o Spring com -Djdk.tracePinnedThreads=full: o log mostra onde houve pinning. É um bom tópico de estudo.
A memória não tem limite. Os registros ficam lá até você clicar em "Limpar memória". Num sistema real, você removeria o registro depois de confirmar a gravação.
O tópico cursos é novo. O Spring o cria na subida (3 partições). Se quiser o Cenário Connect também para cursos, o conector é igual ao das escolas, trocando topics e table.name.format por cursos. Aí o escola_uuid precisaria do trigger da fase 2, porque o escolaid é obrigatório. Posso montar isso depois, se fizer sentido para o estudo.

Se algum passo der erro, me mande a mensagem. Antes disso, confirme que o java -version mostra 21 ou mais, porque sem isso o isVirtual() nem compila.
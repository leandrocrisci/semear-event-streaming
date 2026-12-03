import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  makeStyles, tokens, Button, Badge, Spinner, Switch, TabList, Tab, MessageBar, MessageBarBody, Text,
  Select, Input, Textarea, Field, Dialog, DialogSurface, DialogBody, DialogTitle, DialogContent, DialogActions,
} from '@fluentui/react-components';
import {
  ArrowSync24Regular, Add24Regular, Delete24Regular, Edit24Regular, Copy24Regular, Database24Regular,
  Warning24Regular, CheckmarkCircle24Regular, DocumentText24Regular, ArrowDownload24Regular, ArrowUpload24Regular,
} from '@fluentui/react-icons';
import { getModulosLab } from '../services/api';
import type { ModuloLab } from '../types';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/EmptyState';
import { KpiCard } from '../components/KpiCard';
import { mensagemDeErro } from '../utils/erroApi';
import { useAuth } from '../context/AuthContext';
import SchemaImportacao from './SchemaImportacao';
import SchemaContratoPage from './SchemaContratoPage';

/* ------------------------------------------------------------------ */
/* Estilos (letras grandes e contraste alto, como nas outras páginas)  */
/* ------------------------------------------------------------------ */
const useStyles = makeStyles({
  page: { padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px', fontSize: '16px' },
  kpiGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' },
  caixa: {
    display: 'flex', flexDirection: 'column', gap: '10px', padding: '14px 16px',
    backgroundColor: tokens.colorNeutralBackground2, borderRadius: tokens.borderRadiusMedium,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
  },
  linha: { display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' },
  codigo: {
    margin: 0, padding: '12px', fontFamily: 'Consolas, monospace', fontSize: '14px', lineHeight: '1.5',
    whiteSpace: 'pre-wrap', wordBreak: 'break-word', backgroundColor: tokens.colorNeutralBackground1,
    border: `1px solid ${tokens.colorNeutralStroke1}`, borderRadius: tokens.borderRadiusMedium,
    color: tokens.colorNeutralForeground1,
  },
  tabelaWrap: {
    border: `1px solid ${tokens.colorNeutralStroke1}`, borderRadius: tokens.borderRadiusMedium, overflow: 'auto',
  },
  tabela: { width: '100%', borderCollapse: 'collapse', fontSize: '15px' },
  th: {
    textAlign: 'left', padding: '10px 12px', backgroundColor: tokens.colorNeutralBackground3,
    borderBottom: `1px solid ${tokens.colorNeutralStroke1}`,
  },
  td: { padding: '10px 12px', borderBottom: `1px solid ${tokens.colorNeutralStroke2}` },
  entrada: {
    display: 'flex', flexDirection: 'column', gap: '8px', padding: '12px 14px',
    border: `1px solid ${tokens.colorNeutralStroke1}`, borderRadius: tokens.borderRadiusMedium,
    backgroundColor: tokens.colorNeutralBackground1,
  },
  rotulo: { fontWeight: tokens.fontWeightSemibold, color: tokens.colorBrandForeground1 },
});

/* ------------------------------------------------------------------ */
/* Tipos e constantes                                                  */
/* ------------------------------------------------------------------ */
const BASE_PADRAO = 'http://localhost:8081';
const CT = 'application/vnd.schemaregistry.v1+json';
const COMPAT = ['BACKWARD', 'BACKWARD_TRANSITIVE', 'FORWARD', 'FORWARD_TRANSITIVE', 'FULL', 'FULL_TRANSITIVE', 'NONE'];
const TIPOS = ['AVRO', 'JSON', 'PROTOBUF'];
const KB_KEY = 'schema-registry-kb-v1';
const BASE_KEY = 'schema-registry-url';

interface Versao { subject: string; version: number; id: number; schema: string; schemaType?: string }
interface SubjectInfo { subject: string; versoes: number[]; ultima: Versao; compat: string }
interface Comando { id: number; hora: string; comando: string; status: number; resposta: string }
interface Anotacao { id: string; pergunta: string; resposta: string; criadoEm: number }
interface Editor { subject: string; novo: boolean; tipo: string; schema: string; teste: string }
interface FormKb { id?: string; pergunta: string; resposta: string }

const MODELO_AVRO = JSON.stringify({
  type: 'record', name: 'Exemplo', namespace: 'semear.lab',
  fields: [{ name: 'uuid', type: 'string' }, { name: 'nome', type: 'string' }],
}, null, 2);

const bonito = (texto: string) => {
  try { return JSON.stringify(JSON.parse(texto), null, 2); } catch { return texto; }
};
const normalizar = (texto: string) => {
  try { return JSON.stringify(JSON.parse(texto)); } catch { return texto.trim(); }
};
const montarCurl = (base: string, metodo: string, caminho: string, corpo?: unknown) => {
  const partes = ['curl -s'];
  if (metodo !== 'GET') partes.push(`-X ${metodo}`);
  if (corpo !== undefined) partes.push(`-H "Content-Type: ${CT}"`, `--data '${JSON.stringify(corpo)}'`);
  partes.push(`${base}${caminho}`);
  return partes.join(' ');
};
const mensagemSr = (dados: unknown, status: number) => {
  const d = dados as { message?: string; error_code?: number } | null;
  return `Schema Registry respondeu ${status}${d?.error_code ? ` (código ${d.error_code})` : ''}: ${d?.message ?? 'erro sem detalhe'}`;
};

/* ------------------------------------------------------------------ */
/* Base de conhecimento inicial (curso Schema Registry 101)            */
/* ------------------------------------------------------------------ */
const bloco = (texto: string) => ['```', texto, '```'].join('\n');
const passo = (texto: string, comando: string, saida?: string) =>
  [texto, bloco(comando), ...(saida ? ['Resposta esperada:', bloco(saida)] : [])].join('\n\n');

const SCHEMA_EX = String.raw`{"schema":"{\"type\":\"record\",\"name\":\"Escola\",\"fields\":[{\"name\":\"uuid\",\"type\":\"string\"},{\"name\":\"nome\",\"type\":\"string\"}]}"}`;
const SCHEMA_V2 = String.raw`{"schema":"{\"type\":\"record\",\"name\":\"Escola\",\"fields\":[{\"name\":\"uuid\",\"type\":\"string\"},{\"name\":\"nome\",\"type\":\"string\"},{\"name\":\"email\",\"type\":[\"null\",\"string\"],\"default\":null}]}"}`;
const SCHEMA_V3 = String.raw`{"schema":"{\"type\":\"record\",\"name\":\"Escola\",\"fields\":[{\"name\":\"uuid\",\"type\":\"string\"},{\"name\":\"nome\",\"type\":\"string\"},{\"name\":\"telefone\",\"type\":\"string\"}]}"}`;
const H = `-H "Content-Type: ${CT}"`;

const SEED: Anotacao[] = [
  {
    id: 'seed-1', criadoEm: 1,
    pergunta: 'Como subir o Schema Registry no Docker e liberar o acesso pela página?',
    resposta: [
      passo(
        'Adicione o serviço ao docker-compose (ajuste o nome do broker e a porta interna para o seu lab). As duas últimas variáveis liberam o CORS para esta página conseguir chamar o Schema Registry pelo navegador:',
        [
          'schema-registry:',
          '  image: confluentinc/cp-schema-registry:latest',
          '  container_name: schema-registry',
          '  ports: ["8081:8081"]',
          '  environment:',
          '    SCHEMA_REGISTRY_HOST_NAME: schema-registry',
          '    SCHEMA_REGISTRY_KAFKASTORE_BOOTSTRAP_SERVERS: broker:29092',
          '    SCHEMA_REGISTRY_LISTENERS: http://0.0.0.0:8081',
          "    SCHEMA_REGISTRY_ACCESS_CONTROL_ALLOW_ORIGIN: '*'",
          '    SCHEMA_REGISTRY_ACCESS_CONTROL_ALLOW_METHODS: GET,POST,PUT,DELETE,OPTIONS',
        ].join('\n'),
      ),
      passo('Suba e confira se está de pé:', 'docker compose up -d schema-registry\ncurl -s http://localhost:8081/', '{}'),
      'Obs.: os curl desta base são para Git Bash/Linux/WSL. No PowerShell, use curl.exe e outro formato de aspas.',
    ].join('\n\n'),
  },
  {
    id: 'seed-2', criadoEm: 2,
    pergunta: 'Como listar os subjects e os tipos de schema suportados?',
    resposta: [
      passo('Subjects registrados (vazio no começo):', 'curl -s http://localhost:8081/subjects', '[]'),
      passo('Depois de registrar o schema de escolas:', 'curl -s http://localhost:8081/subjects', '["escolas-value"]'),
      passo('Tipos suportados:', 'curl -s http://localhost:8081/schemas/types', '["JSON","PROTOBUF","AVRO"]'),
    ].join('\n\n'),
  },
  {
    id: 'seed-3', criadoEm: 3,
    pergunta: 'Como registrar um schema Avro novo (subject escolas-value)?',
    resposta: [
      passo(
        'O corpo leva o schema Avro como texto dentro do campo "schema". A convenção do subject é <tópico>-value:',
        `curl -s -X POST ${H} --data '${SCHEMA_EX}' http://localhost:8081/subjects/escolas-value/versions`,
        '{"id":1}',
      ),
      'O id é global no Schema Registry (identifica o schema); a versão é por subject. Registrar o mesmo schema de novo devolve o mesmo id, sem criar versão nova.',
    ].join('\n\n'),
  },
  {
    id: 'seed-4', criadoEm: 4,
    pergunta: 'Como consultar versões, a última versão e o schema pelo id?',
    resposta: [
      passo('Versões do subject:', 'curl -s http://localhost:8081/subjects/escolas-value/versions', '[1]'),
      passo(
        'Última versão (o schema volta como texto):',
        'curl -s http://localhost:8081/subjects/escolas-value/versions/latest',
        '{"subject":"escolas-value","version":1,"id":1,"schema":"{\\"type\\":\\"record\\",\\"name\\":\\"Escola\\",...}"}',
      ),
      passo('Schema pelo id global:', 'curl -s http://localhost:8081/schemas/ids/1', '{"schema":"{\\"type\\":\\"record\\",...}"}'),
    ].join('\n\n'),
  },
  {
    id: 'seed-5', criadoEm: 5,
    pergunta: 'Como funciona a compatibilidade? (ver nível e testar antes de registrar)',
    resposta: [
      passo('Nível global (padrão BACKWARD):', 'curl -s http://localhost:8081/config', '{"compatibilityLevel":"BACKWARD"}'),
      passo(
        'Testar um schema com campo novo COM default (compatível):',
        `curl -s -X POST ${H} --data '${SCHEMA_V2}' http://localhost:8081/compatibility/subjects/escolas-value/versions/latest`,
        '{"is_compatible":true}',
      ),
      passo(
        'Testar um schema com campo novo SEM default (incompatível em BACKWARD):',
        `curl -s -X POST ${H} --data '${SCHEMA_V3}' http://localhost:8081/compatibility/subjects/escolas-value/versions/latest`,
        '{"is_compatible":false}',
      ),
      'Regra de bolso (BACKWARD): quem lê com o schema novo precisa conseguir ler dados antigos. Por isso campo novo precisa de default; remover campo é permitido.',
    ].join('\n\n'),
  },
  {
    id: 'seed-6', criadoEm: 6,
    pergunta: 'Como evoluir o schema (registrar a versão 2) e mudar a compatibilidade do subject?',
    resposta: [
      passo(
        'Registre o schema compatível como nova versão:',
        `curl -s -X POST ${H} --data '${SCHEMA_V2}' http://localhost:8081/subjects/escolas-value/versions`,
        '{"id":2}',
      ),
      passo('Confira as versões:', 'curl -s http://localhost:8081/subjects/escolas-value/versions', '[1,2]'),
      passo(
        'Mudar a compatibilidade só deste subject:',
        `curl -s -X PUT ${H} --data '{"compatibility":"FULL"}' http://localhost:8081/config/escolas-value`,
        '{"compatibility":"FULL"}',
      ),
    ].join('\n\n'),
  },
  {
    id: 'seed-7', criadoEm: 7,
    pergunta: 'Como excluir uma versão ou um subject (soft delete e hard delete)?',
    resposta: [
      passo('Excluir só a versão 2 (soft delete, devolve o número da versão):', 'curl -s -X DELETE http://localhost:8081/subjects/escolas-value/versions/2', '2'),
      passo('Excluir o subject inteiro (soft delete, devolve as versões):', 'curl -s -X DELETE http://localhost:8081/subjects/escolas-value', '[1]'),
      passo('Exclusão definitiva (só funciona depois do soft delete):', 'curl -s -X DELETE "http://localhost:8081/subjects/escolas-value?permanent=true"', '[1]'),
      'Soft delete esconde o subject da listagem, mas o id ainda existe. Hard delete apaga de vez. Use só no ambiente de estudo.',
    ].join('\n\n'),
  },
  {
    id: 'seed-8', criadoEm: 8,
    pergunta: 'Como produzir e consumir mensagens Avro usando o schema registrado?',
    resposta: [
      'Ajuste os nomes do container, do broker e a porta interna para o seu docker-compose.',
      passo(
        'Producer (digite uma linha JSON por mensagem e finalize com Ctrl+C):',
        `docker exec -it schema-registry kafka-avro-console-producer --bootstrap-server broker:29092 --topic escolas --property schema.registry.url=http://schema-registry:8081 --property value.schema.id=1`,
        '{"uuid":"1","nome":"Escola A"}',
      ),
      passo(
        'Consumer:',
        `docker exec -it schema-registry kafka-avro-console-consumer --bootstrap-server broker:29092 --topic escolas --from-beginning --property schema.registry.url=http://schema-registry:8081`,
        '{"uuid":"1","nome":"Escola A"}',
      ),
    ].join('\n\n'),
  },
];

const lerKb = (): Anotacao[] => {
  try {
    const texto = localStorage.getItem(KB_KEY);
    if (texto) return JSON.parse(texto) as Anotacao[];
  } catch { /* usa a base inicial */ }
  return SEED;
};

/* Renderiza texto com blocos ``` como código, com botão de copiar */
const Texto = ({ texto, classe, copiar }: { texto: string; classe: string; copiar: (t: string) => void }) => (
  <>
    {texto.split('```').map((parte, i) => (
      i % 2 === 1 ? (
        <div key={i} style={{ position: 'relative' }}>
          <pre className={classe}>{parte.replace(/^\n/, '').replace(/\n$/, '')}</pre>
          <Button
            size="small" icon={<Copy24Regular />} aria-label="Copiar comando"
            style={{ position: 'absolute', top: 6, right: 6 }}
            onClick={() => copiar(parte.replace(/^\n/, '').replace(/\n$/, ''))}
          />
        </div>
      ) : (parte.trim() && <Text key={i} style={{ whiteSpace: 'pre-wrap', fontSize: 16 }}>{parte.trim()}</Text>)
    ))}
  </>
);

type Aba = 'schemas' | 'homologacao' | 'importar' | 'contratos' | 'estudo';
type StatusHomolog = 'PENDENTE' | 'DIFERENTE' | 'HOMOLOGADO';
const STATUS: Record<StatusHomolog, { texto: string; cor: 'warning' | 'danger' | 'success' }> = {
  PENDENTE: { texto: 'Pendente: não está no Schema Registry', cor: 'warning' },
  DIFERENTE: { texto: 'Diferente da última versão registrada', cor: 'danger' },
  HOMOLOGADO: { texto: 'Homologado', cor: 'success' },
};

/* ------------------------------------------------------------------ */
/* Página                                                              */
/* ------------------------------------------------------------------ */
export default function SchemaRegistry() {
  const styles = useStyles();
  const { isAdmin } = useAuth();
  const [aba, setAba] = useState<Aba>('schemas');
  const [base, setBase] = useState(() => {
    try { return localStorage.getItem(BASE_KEY) || BASE_PADRAO; } catch { return BASE_PADRAO; }
  });
  const [subjects, setSubjects] = useState<SubjectInfo[]>([]);
  const [modulos, setModulos] = useState<ModuloLab[]>([]);
  const [sel, setSel] = useState('');
  const [verSel, setVerSel] = useState(0);
  const [schemaSel, setSchemaSel] = useState('');
  const [loading, setLoading] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [auto, setAuto] = useState(true);
  const [erro, setErro] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [historico, setHistorico] = useState<Comando[]>([]);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [kb, setKb] = useState<Anotacao[]>(lerKb);
  const [busca, setBusca] = useState('');
  const [formKb, setFormKb] = useState<FormKb | null>(null);
  const arquivo = useRef<HTMLInputElement>(null);

  useEffect(() => { try { localStorage.setItem(KB_KEY, JSON.stringify(kb)); } catch { /* sem armazenamento */ } }, [kb]);
  useEffect(() => { try { localStorage.setItem(BASE_KEY, base); } catch { /* sem armazenamento */ } }, [base]);

  /* Chamada ao Schema Registry; registra o curl equivalente no console */
  const chamar = useCallback(async (metodo: string, caminho: string, corpo?: unknown, registrar = true): Promise<unknown> => {
    const comando = montarCurl(base, metodo, caminho, corpo);
    const anotar = (status: number, dados: unknown) => {
      if (!registrar) return;
      const resposta = typeof dados === 'string' ? dados : JSON.stringify(dados, null, 2) ?? '';
      setHistorico(h => [{ id: Date.now() + Math.random(), hora: new Date().toLocaleTimeString('pt-BR'), comando, status, resposta }, ...h].slice(0, 30));
    };
    let resultado: { status: number; dados: unknown };
    try {
      const r = await fetch(`${base}${caminho}`, {
        method: metodo,
        headers: corpo !== undefined ? { 'Content-Type': CT } : undefined,
        body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
      });
      const texto = await r.text();
      let dados: unknown;
      try { dados = texto ? JSON.parse(texto) : null; } catch { dados = texto; }
      resultado = { status: r.status, dados };
    } catch {
      anotar(0, 'Sem resposta (container parado, URL errada ou CORS bloqueado).');
      throw new Error(`Não consegui falar com o Schema Registry em ${base}. Confira o container, a URL e o CORS (veja a aba Estudo).`);
    }
    const { status, dados } = resultado;
    anotar(status, dados);
    if (status >= 400) throw new Error(mensagemSr(dados, status));
    return dados;
  }, [base]);

  const carregarSubjects = useCallback(async () => {
    const nomes = (await chamar('GET', '/subjects', undefined, false)) as string[];
    const infos = await Promise.all(nomes.map(async subject => {
      const s = encodeURIComponent(subject);
      const [versoes, ultima] = await Promise.all([
        chamar('GET', `/subjects/${s}/versions`, undefined, false) as Promise<number[]>,
        chamar('GET', `/subjects/${s}/versions/latest`, undefined, false) as Promise<Versao>,
      ]);
      let compat = '—';
      try {
        const c = (await chamar('GET', `/config/${s}?defaultToGlobal=true`, undefined, false)) as { compatibilityLevel?: string };
        compat = c.compatibilityLevel ?? '—';
      } catch { /* mantém o traço */ }
      return { subject, versoes, ultima, compat } as SubjectInfo;
    }));
    setSubjects(infos.sort((a, b) => a.subject.localeCompare(b.subject)));
  }, [chamar]);

  const atualizar = useCallback(async (mostrar = false) => {
    if (mostrar) setLoading(true);
    const [sr, mod] = await Promise.allSettled([carregarSubjects(), getModulosLab()]);
    if (sr.status === 'rejected') setErro(sr.reason instanceof Error ? sr.reason.message : 'Falha ao ler o Schema Registry.');
    else setErro('');
    if (mod.status === 'fulfilled') setModulos(mod.value.data);
    else if (sr.status === 'fulfilled') setErro(mensagemDeErro(mod.reason, 'ler os módulos Kafka'));
    setLoading(false);
  }, [carregarSubjects]);

  useEffect(() => { void atualizar(true); }, [atualizar]);

  useEffect(() => {
    if (!auto) return undefined;
    const timer = window.setInterval(() => { void atualizar(); }, 10000);
    return () => window.clearInterval(timer);
  }, [auto, atualizar]);

  const atual = subjects.find(s => s.subject === sel);

  useEffect(() => {
    if (sel && !atual) { setSel(''); setVerSel(0); setSchemaSel(''); return; }
    if (atual && !atual.versoes.includes(verSel)) setVerSel(atual.versoes[atual.versoes.length - 1] ?? 0);
  }, [atual, sel, verSel]);

  useEffect(() => {
    if (!sel || !verSel) { setSchemaSel(''); return undefined; }
    let ativo = true;
    chamar('GET', `/subjects/${encodeURIComponent(sel)}/versions/${verSel}`, undefined, false)
      .then(v => { if (ativo) setSchemaSel((v as Versao).schema); })
      .catch(() => { if (ativo) setSchemaSel(''); });
    return () => { ativo = false; };
  }, [sel, verSel, chamar, subjects]);

  const executar = async (nome: string, fn: () => Promise<string | void>) => {
    setOcupado(true);
    setErro('');
    setMensagem('');
    try {
      const retorno = await fn();
      if (retorno) setMensagem(retorno);
      await carregarSubjects();
    } catch (e) {
      setErro(e instanceof Error ? e.message : `Falha ao ${nome}.`);
    } finally {
      setOcupado(false);
    }
  };

  const corpoSchema = (tipo: string, schema: string) => ({
    schemaType: tipo,
    schema: tipo === 'PROTOBUF' ? schema : normalizar(schema),
  });

  const registrarSchema = async (subject: string, tipo: string, schema: string) => {
    const r = (await chamar('POST', `/subjects/${encodeURIComponent(subject)}/versions`, corpoSchema(tipo, schema))) as { id: number };
    return `Schema de ${subject} registrado (id ${r.id}).`;
  };

  const testarCompat = async (subject: string, tipo: string, schema: string) => {
    const r = (await chamar('POST', `/compatibility/subjects/${encodeURIComponent(subject)}/versions/latest`, corpoSchema(tipo, schema))) as { is_compatible: boolean };
    return r.is_compatible ? 'Compatível com a última versão.' : 'INCOMPATÍVEL com a última versão (nível de compatibilidade do subject).';
  };

  const copiar = (texto: string) => {
    void navigator.clipboard?.writeText(texto);
    setMensagem('Copiado.');
  };

  /* Homologação: compara o schema de cada módulo com o registrado */
  const homolog = useMemo(() => modulos.map(m => {
    const info = subjects.find(s => s.subject === m.subject);
    let status: StatusHomolog = 'PENDENTE';
    if (info) status = normalizar(info.ultima.schema) === normalizar(m.schema) ? 'HOMOLOGADO' : 'DIFERENTE';
    return { modulo: m, info, status };
  }), [modulos, subjects]);
  const contarH = (s: StatusHomolog) => homolog.filter(h => h.status === s).length;

  /* Base de conhecimento */
  const kbFiltrada = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    const lista = [...kb].sort((a, b) => b.criadoEm - a.criadoEm);
    return termo ? lista.filter(a => `${a.pergunta} ${a.resposta}`.toLowerCase().includes(termo)) : lista;
  }, [kb, busca]);

  const salvarKb = () => {
    if (!formKb || !formKb.pergunta.trim()) return;
    if (formKb.id) {
      setKb(l => l.map(a => (a.id === formKb.id ? { ...a, pergunta: formKb.pergunta, resposta: formKb.resposta } : a)));
    } else {
      setKb(l => [...l, { id: `kb-${Date.now()}`, pergunta: formKb.pergunta, resposta: formKb.resposta, criadoEm: Date.now() }]);
    }
    setFormKb(null);
  };

  const guardarComando = (c: Comando) => {
    const resposta = [`Resposta (HTTP ${c.status || 'sem resposta'}):`, bloco(c.resposta)].join('\n\n');
    setKb(l => [...l, {
      id: `kb-${Date.now()}`, criadoEm: Date.now(),
      pergunta: `Comando executado pela página (${c.hora})`,
      resposta: [bloco(c.comando), resposta].join('\n\n'),
    }]);
    setMensagem('Comando salvo na base de conhecimento (aba Estudo).');
  };

  const exportar = () => {
    const blob = new Blob([JSON.stringify(kb, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'base-conhecimento-schema-registry.json';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const importar = async (file?: File) => {
    if (!file) return;
    try {
      const lista = JSON.parse(await file.text()) as Anotacao[];
      setKb(atualLista => {
        const mapa = new Map(atualLista.map(a => [a.id, a]));
        lista.forEach(a => { if (a.id && a.pergunta) mapa.set(a.id, a); });
        return [...mapa.values()];
      });
      setMensagem(`${lista.length} anotação(ões) importada(s).`);
    } catch {
      setErro('Arquivo inválido: use um JSON exportado por esta página.');
    }
  };

  const consoleComandos = (
    <section className={styles.caixa} aria-label="Console de comandos">
      <div className={styles.linha}>
        <Text weight="semibold" size={500}>Console: comandos executados pela página</Text>
        <Button size="small" appearance="outline" disabled={historico.length === 0} onClick={() => setHistorico([])}>Limpar</Button>
      </div>
      <Text>Cada botão acima roda um comando no Schema Registry. Aqui aparece o curl equivalente e a resposta real, para você repetir no terminal.</Text>
      {historico.length === 0 && <Text italic>Nenhum comando executado ainda.</Text>}
      {historico.map(c => (
        <div key={c.id} className={styles.entrada}>
          <div className={styles.linha}>
            <Text>{c.hora}</Text>
            <Badge appearance="filled" color={c.status >= 200 && c.status < 300 ? 'success' : 'danger'}>
              {c.status ? `HTTP ${c.status}` : 'Sem resposta'}
            </Badge>
            <Button size="small" onClick={() => copiar(c.comando)} icon={<Copy24Regular />}>Copiar comando</Button>
            <Button size="small" onClick={() => guardarComando(c)} icon={<Add24Regular />}>Salvar na base de estudo</Button>
          </div>
          <pre className={styles.codigo}>{c.comando}</pre>
          <pre className={styles.codigo}>{c.resposta}</pre>
        </div>
      ))}
    </section>
  );

  return (
    <div className={styles.page}>
      <PageHeader
        icon={<DocumentText24Regular />}
        title="Schema Registry"
        subtitle="Schemas, versões e homologação no Kafka local, mais uma base de estudo de Confluent"
        actions={
          <>
            <Switch label="Atualizar sozinho" checked={auto} onChange={(_, d) => setAuto(d.checked)} />
            <Button icon={<ArrowSync24Regular />} appearance="outline" disabled={ocupado || loading} onClick={() => { void atualizar(true); }}>
              Atualizar
            </Button>
            <Button
              icon={<Add24Regular />} appearance="primary" disabled={!isAdmin || ocupado}
              onClick={() => setEditor({ subject: '', novo: true, tipo: 'AVRO', schema: MODELO_AVRO, teste: '' })}
            >
              Novo schema
            </Button>
          </>
        }
      />

      <section className={styles.linha} aria-label="Endereço do Schema Registry">
        <Field label="URL do Schema Registry (Docker)" style={{ minWidth: 320 }}>
          <Input value={base} onChange={(_, d) => setBase(d.value.trim().replace(/\/$/, ''))} />
        </Field>
        <Badge appearance="filled" color={erro.includes('Não consegui') ? 'danger' : subjects.length >= 0 && !loading ? 'success' : 'informative'}>
          {erro.includes('Não consegui') ? 'Sem conexão' : 'Conectado'}
        </Badge>
      </section>

      <TabList selectedValue={aba} onTabSelect={(_, d) => setAba(d.value as Aba)}>
        <Tab value="schemas">Schemas e versões</Tab>
        <Tab value="homologacao">
          Homologação{contarH('PENDENTE') + contarH('DIFERENTE') > 0 ? ` (${contarH('PENDENTE') + contarH('DIFERENTE')})` : ''}
        </Tab>
        <Tab value="importar">Importar endpoint</Tab>
        <Tab value="contratos">Contratos</Tab>
        <Tab value="estudo">Estudo: comandos e respostas</Tab>
      </TabList>

      {erro && <MessageBar intent="error"><MessageBarBody>{erro}</MessageBarBody></MessageBar>}
      {mensagem && <MessageBar intent="success"><MessageBarBody>{mensagem}</MessageBarBody></MessageBar>}
      {!isAdmin && aba !== 'estudo' && (
        <MessageBar intent="info">
          <MessageBarBody>Entre como professor para registrar, alterar e excluir schemas.</MessageBarBody>
        </MessageBar>
      )}

      {/* ---------------------------- Schemas ---------------------------- */}
      {aba === 'schemas' && (
        <>
          <section className={styles.kpiGrid} aria-label="Resumo">
            <KpiCard icon={<DocumentText24Regular />} label="Subjects" value={subjects.length} tone="neutral" />
            <KpiCard icon={<Database24Regular />} label="Versões no total" value={subjects.reduce((n, s) => n + s.versoes.length, 0)} tone="neutral" />
            <KpiCard
              icon={<Warning24Regular />} label="Módulos sem schema"
              value={contarH('PENDENTE')} tone={contarH('PENDENTE') > 0 ? 'warning' : 'neutral'}
            />
          </section>

          {loading ? <Spinner label="Lendo o Schema Registry..." /> : (
            <div className={styles.tabelaWrap}>
              <table className={styles.tabela} aria-label="Subjects registrados">
                <thead>
                  <tr>
                    <th className={styles.th}>Subject</th>
                    <th className={styles.th}>Versões</th>
                    <th className={styles.th}>Última (id)</th>
                    <th className={styles.th}>Tipo</th>
                    <th className={styles.th}>Compatibilidade</th>
                    <th className={styles.th} />
                  </tr>
                </thead>
                <tbody>
                  {subjects.map(s => (
                    <tr key={s.subject} style={s.subject === sel ? { backgroundColor: tokens.colorNeutralBackground1Selected } : undefined}>
                      <td className={styles.td}><b>{s.subject}</b></td>
                      <td className={styles.td}>{s.versoes.join(', ')}</td>
                      <td className={styles.td}>v{s.ultima.version} (id {s.ultima.id})</td>
                      <td className={styles.td}>{s.ultima.schemaType ?? 'AVRO'}</td>
                      <td className={styles.td}>{s.compat}</td>
                      <td className={styles.td}>
                        <Button size="small" appearance={s.subject === sel ? 'primary' : 'outline'} onClick={() => setSel(s.subject)}>
                          Abrir
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {subjects.length === 0 && <EmptyState message="Nenhum subject no Schema Registry. Use Novo schema ou a aba Homologação." />}
            </div>
          )}

          {atual && (
            <section className={styles.caixa} aria-label={`Detalhes de ${atual.subject}`}>
              <div className={styles.linha}>
                <Text weight="semibold" size={500}>{atual.subject}</Text>
                <Field label="Compatibilidade do subject" orientation="horizontal">
                  <Select
                    value={atual.compat} disabled={!isAdmin || ocupado}
                    onChange={e => executar('alterar a compatibilidade', async () => {
                      await chamar('PUT', `/config/${encodeURIComponent(atual.subject)}`, { compatibility: e.target.value });
                      return `Compatibilidade de ${atual.subject} agora é ${e.target.value}.`;
                    })}
                  >
                    {!COMPAT.includes(atual.compat) && <option value={atual.compat}>{atual.compat}</option>}
                    {COMPAT.map(c => <option key={c} value={c}>{c}</option>)}
                  </Select>
                </Field>
              </div>

              <div className={styles.linha} role="group" aria-label="Versões">
                <Text weight="semibold">Versões:</Text>
                {atual.versoes.map(v => (
                  <Button key={v} size="small" appearance={v === verSel ? 'primary' : 'outline'} onClick={() => setVerSel(v)}>v{v}</Button>
                ))}
              </div>

              <pre className={styles.codigo}>{schemaSel ? bonito(schemaSel) : 'Carregando o schema...'}</pre>

              <div className={styles.linha}>
                <Button
                  icon={<Edit24Regular />} appearance="primary" disabled={!isAdmin || ocupado || !schemaSel}
                  onClick={() => setEditor({
                    subject: atual.subject, novo: false, tipo: atual.ultima.schemaType ?? 'AVRO',
                    schema: bonito(atual.ultima.schema), teste: '',
                  })}
                >
                  Alterar (nova versão)
                </Button>
                <Button
                  icon={<Delete24Regular />} appearance="outline" disabled={!isAdmin || ocupado || !verSel}
                  onClick={() => {
                    if (!window.confirm(`Excluir a versão ${verSel} de ${atual.subject} (soft delete)?`)) return;
                    void executar('excluir a versão', async () => {
                      await chamar('DELETE', `/subjects/${encodeURIComponent(atual.subject)}/versions/${verSel}`);
                      return `Versão ${verSel} de ${atual.subject} excluída (soft delete).`;
                    });
                  }}
                >
                  Excluir versão
                </Button>
                <Button
                  icon={<Delete24Regular />} appearance="outline" disabled={!isAdmin || ocupado}
                  onClick={() => {
                    if (!window.confirm(`Excluir o subject ${atual.subject} (soft delete)?`)) return;
                    void executar('excluir o subject', async () => {
                      await chamar('DELETE', `/subjects/${encodeURIComponent(atual.subject)}`);
                      return `Subject ${atual.subject} excluído (soft delete).`;
                    });
                  }}
                >
                  Excluir subject
                </Button>
                <Button
                  icon={<Delete24Regular />} appearance="outline" disabled={!isAdmin || ocupado}
                  onClick={() => {
                    if (!window.confirm(`Excluir DEFINITIVAMENTE ${atual.subject}? Soft delete seguido de hard delete. Não tem volta.`)) return;
                    void executar('excluir definitivamente', async () => {
                      const s = encodeURIComponent(atual.subject);
                      await chamar('DELETE', `/subjects/${s}`);
                      await chamar('DELETE', `/subjects/${s}?permanent=true`);
                      return `Subject ${atual.subject} excluído definitivamente.`;
                    });
                  }}
                >
                  Excluir definitivamente
                </Button>
              </div>
            </section>
          )}
          {consoleComandos}
        </>
      )}

      {/* --------------------------- Homologação -------------------------- */}
      {aba === 'homologacao' && (
        <>
          <section className={styles.kpiGrid} aria-label="Resumo da homologação">
            <KpiCard icon={<Warning24Regular />} label="Pendentes" value={contarH('PENDENTE')} tone={contarH('PENDENTE') > 0 ? 'warning' : 'neutral'} />
            <KpiCard icon={<Warning24Regular />} label="Diferentes do registrado" value={contarH('DIFERENTE')} tone={contarH('DIFERENTE') > 0 ? 'danger' : 'neutral'} />
            <KpiCard icon={<CheckmarkCircle24Regular />} label="Homologados" value={contarH('HOMOLOGADO')} tone={contarH('HOMOLOGADO') > 0 ? 'success' : 'neutral'} />
          </section>
          <Text>
            Cada módulo/endpoint do projeto traz o seu schema Avro. Quando um módulo novo aparece aqui como pendente,
            confira o schema e clique em registrar para enviá-lo ao Schema Registry do Docker. Se o schema for igual
            ao já registrado, o Schema Registry devolve o mesmo id e não cria versão nova.
          </Text>
          {loading ? <Spinner label="Lendo módulos e schemas..." /> : homolog.map(({ modulo, info, status }) => (
            <section key={modulo.nome} className={styles.caixa} aria-label={`Módulo ${modulo.titulo}`}>
              <div className={styles.linha}>
                <Text weight="semibold" size={500}>{modulo.titulo}</Text>
                <Badge appearance="filled" color={STATUS[status].cor}>{STATUS[status].texto}</Badge>
              </div>
              <div className={styles.linha}>
                <Text>Subject: <b>{modulo.subject}</b></Text>
                <Text>Tópico: <b>{modulo.topico}</b></Text>
                {info && <Text>Registrado: <b>v{info.ultima.version} (id {info.ultima.id})</b></Text>}
              </div>
              <details>
                <summary>Ver o schema do módulo</summary>
                <pre className={styles.codigo}>{bonito(modulo.schema)}</pre>
              </details>
              <div className={styles.linha}>
                <Button
                  icon={<Database24Regular />} appearance="primary"
                  disabled={!isAdmin || ocupado || status === 'HOMOLOGADO'}
                  onClick={() => executar('registrar o schema', () => registrarSchema(modulo.subject, 'AVRO', modulo.schema))}
                >
                  {status === 'PENDENTE' ? 'Registrar no Schema Registry' : 'Registrar nova versão'}
                </Button>
                {status === 'DIFERENTE' && (
                  <Button
                    appearance="outline" disabled={ocupado}
                    onClick={() => executar('testar a compatibilidade', () => testarCompat(modulo.subject, 'AVRO', modulo.schema))}
                  >
                    Testar compatibilidade
                  </Button>
                )}
              </div>
            </section>
          ))}
          {!loading && homolog.length === 0 && <EmptyState message="Nenhum módulo retornado pela API." />}
          {consoleComandos}
        </>
      )}

      {/* ----------------------- Importar e Contratos ---------------------- */}
      {aba === 'importar' && (
        <SchemaImportacao isAdmin={isAdmin} aoMudarRegistry={() => { void atualizar(); }} />
      )}
      {aba === 'contratos' && <SchemaContratoPage />}

      {/* ------------------------------ Estudo ---------------------------- */}
      {aba === 'estudo' && (
        <>
          <section className={styles.linha}>
            <Button icon={<Add24Regular />} appearance="primary" onClick={() => setFormKb({ pergunta: '', resposta: '' })}>
              Nova anotação
            </Button>
            <Button icon={<ArrowDownload24Regular />} appearance="outline" onClick={exportar}>Exportar JSON</Button>
            <Button icon={<ArrowUpload24Regular />} appearance="outline" onClick={() => arquivo.current?.click()}>Importar JSON</Button>
            <input
              ref={arquivo} type="file" accept="application/json" hidden
              onChange={e => { void importar(e.target.files?.[0]); e.target.value = ''; }}
            />
            <Input
              aria-label="Buscar na base de estudo" placeholder="Buscar nos prompts e respostas"
              value={busca} onChange={(_, d) => setBusca(d.value)} style={{ minWidth: 280 }}
            />
          </section>
          <Text>
            Cole aqui a pergunta (prompt) e a resposta com os comandos. Blocos entre ``` viram caixas de código com botão de copiar.
            Os dados ficam salvos neste navegador; use Exportar JSON para guardar uma cópia.
          </Text>

          {kbFiltrada.map(a => (
            <section key={a.id} className={styles.caixa} aria-label={a.pergunta}>
              <Text className={styles.rotulo} size={500}>Pergunta</Text>
              <Text style={{ whiteSpace: 'pre-wrap', fontSize: 16 }}>{a.pergunta}</Text>
              <Text className={styles.rotulo} size={500}>Resposta</Text>
              <Texto texto={a.resposta} classe={styles.codigo} copiar={copiar} />
              <div className={styles.linha}>
                <Button size="small" icon={<Edit24Regular />} appearance="outline" onClick={() => setFormKb({ id: a.id, pergunta: a.pergunta, resposta: a.resposta })}>Editar</Button>
                <Button
                  size="small" icon={<Delete24Regular />} appearance="outline"
                  onClick={() => { if (window.confirm('Excluir esta anotação?')) setKb(l => l.filter(x => x.id !== a.id)); }}
                >
                  Excluir
                </Button>
              </div>
            </section>
          ))}
          {kbFiltrada.length === 0 && <EmptyState message="Nenhuma anotação encontrada." />}
        </>
      )}

      {/* ------------------------ Editor de schema ------------------------ */}
      <Dialog open={Boolean(editor)} onOpenChange={(_, d) => { if (!d.open) setEditor(null); }}>
        <DialogSurface style={{ maxWidth: 800, width: '95vw' }}>
          <DialogBody>
            <DialogTitle>{editor?.novo ? 'Novo schema' : `Nova versão de ${editor?.subject}`}</DialogTitle>
            <DialogContent style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <Field label="Subject (convenção: tópico-value)">
                <Input
                  value={editor?.subject ?? ''} disabled={!editor?.novo}
                  onChange={(_, d) => setEditor(e => (e ? { ...e, subject: d.value.trim(), teste: '' } : e))}
                />
              </Field>
              <Field label="Tipo do schema">
                <Select value={editor?.tipo ?? 'AVRO'} disabled={!editor?.novo} onChange={e => { const v = e.target.value; setEditor(ed => (ed ? { ...ed, tipo: v } : ed)); }}>
                  {TIPOS.map(t => <option key={t} value={t}>{t}</option>)}
                </Select>
              </Field>
              <Field label="Schema">
                <Textarea
                  value={editor?.schema ?? ''} rows={14} resize="vertical"
                  textarea={{ style: { fontFamily: 'Consolas, monospace', fontSize: 14 } }}
                  onChange={(_, d) => setEditor(e => (e ? { ...e, schema: d.value, teste: '' } : e))}
                />
              </Field>
              {editor?.teste && (
                <MessageBar intent={editor.teste.startsWith('Compatível') ? 'success' : 'warning'}>
                  <MessageBarBody>{editor.teste}</MessageBarBody>
                </MessageBar>
              )}
            </DialogContent>
            <DialogActions>
              <Button appearance="secondary" onClick={() => setEditor(null)}>Cancelar</Button>
              <Button
                appearance="outline"
                disabled={!editor || ocupado || !subjects.some(s => s.subject === editor.subject)}
                onClick={async () => {
                  if (!editor) return;
                  try {
                    const teste = await testarCompat(editor.subject, editor.tipo, editor.schema);
                    setEditor(e => (e ? { ...e, teste } : e));
                  } catch (e) {
                    setEditor(ed => (ed ? { ...ed, teste: e instanceof Error ? e.message : 'Falha no teste.' } : ed));
                  }
                }}
              >
                Testar compatibilidade
              </Button>
              <Button
                appearance="primary" disabled={!editor || ocupado || !editor.subject || !editor.schema.trim()}
                onClick={() => {
                  if (!editor) return;
                  const { subject, tipo, schema } = editor;
                  setEditor(null);
                  void executar('registrar o schema', () => registrarSchema(subject, tipo, schema));
                }}
              >
                {ocupado ? <Spinner size="tiny" /> : 'Registrar'}
              </Button>
            </DialogActions>
          </DialogBody>
        </DialogSurface>
      </Dialog>

      {/* ------------------------ Editor da base de estudo ------------------------ */}
      <Dialog open={Boolean(formKb)} onOpenChange={(_, d) => { if (!d.open) setFormKb(null); }}>
        <DialogSurface style={{ maxWidth: 800, width: '95vw' }}>
          <DialogBody>
            <DialogTitle>{formKb?.id ? 'Editar anotação' : 'Nova anotação de estudo'}</DialogTitle>
            <DialogContent style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <Field label="Pergunta (o prompt que você fez)" required>
                <Textarea value={formKb?.pergunta ?? ''} rows={4} resize="vertical" onChange={(_, d) => setFormKb(f => (f ? { ...f, pergunta: d.value } : f))} />
              </Field>
              <Field label="Resposta (comandos e respostas esperadas; use ``` para blocos de código)">
                <Textarea
                  value={formKb?.resposta ?? ''} rows={14} resize="vertical"
                  textarea={{ style: { fontFamily: 'Consolas, monospace', fontSize: 14 } }}
                  onChange={(_, d) => setFormKb(f => (f ? { ...f, resposta: d.value } : f))}
                />
              </Field>
            </DialogContent>
            <DialogActions>
              <Button appearance="secondary" onClick={() => setFormKb(null)}>Cancelar</Button>
              <Button appearance="primary" disabled={!formKb?.pergunta.trim()} onClick={salvarKb}>Salvar</Button>
            </DialogActions>
          </DialogBody>
        </DialogSurface>
      </Dialog>
    </div>
  );
}

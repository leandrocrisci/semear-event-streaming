import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  makeStyles, tokens, Button, Badge, Spinner, Switch, TabList, Tab, MessageBar, MessageBarBody, Text, Select,
  DataGrid, DataGridHeader, DataGridHeaderCell, DataGridBody, DataGridRow, DataGridCell,
  TableCellLayout, createTableColumn,
} from '@fluentui/react-components';
import {
  ArrowSync24Regular, Add24Regular, Delete24Regular, Database24Regular, Cloud24Regular, Flash24Regular,
  Warning24Regular, CheckmarkCircle20Regular, Dismiss20Regular, ArrowRight20Regular,
} from '@fluentui/react-icons';
import {
  adiantarLab, criarRegistroLab, getEscolas, getModulosLab, getRegistrosLab,
  gravarPostgresLab, limparMemoriaLab,
} from '../services/api';
import type { EstadoLab, Escola, ModuloLab, RegistroLab } from '../types';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/EmptyState';
import { KpiCard } from '../components/KpiCard';
import { cmpTexto, cmpNumero } from '../utils/tableSort';
import { mensagemDeErro } from '../utils/erroApi';
import { useAuth } from '../context/AuthContext';

const useStyles = makeStyles({
  page: { padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' },
  kpiGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' },
  schemaBox: {
    display: 'flex', flexDirection: 'column', gap: '8px', padding: '12px 14px',
    backgroundColor: tokens.colorNeutralBackground2, borderRadius: tokens.borderRadiusMedium,
  },
  linha: { display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'center' },
  codigo: {
    margin: 0, padding: '12px', fontFamily: 'Consolas, monospace', fontSize: '12px',
    whiteSpace: 'pre-wrap', backgroundColor: tokens.colorNeutralBackground1,
    border: `1px solid ${tokens.colorNeutralStroke2}`, borderRadius: tokens.borderRadiusMedium,
  },
  tableWrap: {
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    borderRadius: tokens.borderRadiusMedium,
    overflow: 'auto',
  },
  mono: { fontFamily: 'Consolas, monospace', fontSize: '11px', wordBreak: 'break-all' },
});

const EXEMPLOS: Record<string, (escolaUuid?: string) => Record<string, unknown>> = {
  escolas: () => ({
    nome: `Escola Lab ${new Date().toLocaleTimeString('pt-BR')}`,
    tipo: 'Estadual',
    telefone: '11999990000',
    email: 'lab@edu.org',
  }),
  enderecos: (escolaUuid = '') => ({
    escola_uuid: escolaUuid,
    logradouro: `Rua Kafka ${new Date().toLocaleTimeString('pt-BR')}`,
    numero: '100',
    bairro: 'Centro',
    cidade: 'São Paulo',
    estado: 'SP',
    cep: '01000-000',
    tipo_localizacao: 'urbana',
    latitude: -23.5505,
    longitude: -46.6333,
    formatted_address: 'Rua Kafka, 100 - Centro, São Paulo - SP',
  }),
  professores: (escolaUuid = '') => ({
    nome: `Professor Lab ${new Date().toLocaleTimeString('pt-BR')}`,
    email: 'professor.lab@example.test',
    telefone: '(11) 90000-0199',
    especialidade: 'Kafka e Schema Registry',
    escola_uuid: escolaUuid,
  }),
};

const ESTADO: Record<EstadoLab, {
  texto: string;
  cor: 'warning' | 'brand' | 'danger' | 'informative' | 'success' | 'subtle';
}> = {
  NA_MEMORIA: { texto: 'Na memória', cor: 'warning' },
  TRANSFERINDO: { texto: 'Transferindo', cor: 'brand' },
  ERRO: { texto: 'Erro', cor: 'danger' },
  NO_KAFKA: { texto: 'Só no Kafka', cor: 'informative' },
  SINCRONIZADO: { texto: 'Kafka + PostgreSQL', cor: 'success' },
  DESATUALIZADO: { texto: 'PostgreSQL desatualizado', cor: 'danger' },
  SO_POSTGRES: { texto: 'Só no PostgreSQL (legado)', cor: 'subtle' },
};

const Local = ({ ok, nome, aviso = false }: { ok: boolean; nome: string; aviso?: boolean }) => (
  <Badge
    appearance={ok ? 'filled' : 'outline'}
    color={aviso ? 'warning' : ok ? 'success' : 'subtle'}
    icon={ok ? <CheckmarkCircle20Regular /> : <Dismiss20Regular />}
    aria-label={`${nome}: ${aviso ? 'desatualizado' : ok ? 'sim' : 'não'}`}
  >
    {aviso ? 'Desatualizado' : ok ? 'Sim' : 'Não'}
  </Badge>
);

const hora = (timestamp?: number) =>
  timestamp != null ? new Date(timestamp).toLocaleTimeString('pt-BR') : '—';

export default function RegistroKafkaPage() {
  const styles = useStyles();
  const { isAdmin } = useAuth();
  const [modulos, setModulos] = useState<ModuloLab[]>([]);
  const [modulo, setModulo] = useState('escolas');
  const [escolas, setEscolas] = useState<Escola[]>([]);
  const [escolaUuid, setEscolaUuid] = useState('');
  const [resultado, setResultado] = useState<{ modulo: string; registros: RegistroLab[] }>({ modulo: '', registros: [] });
  const [carregadoModulo, setCarregadoModulo] = useState('');
  const [recarregando, setRecarregando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const dados = useMemo(() => (resultado.modulo === modulo ? resultado.registros : []), [resultado, modulo]);
  const loading = carregadoModulo !== modulo || recarregando;
  const [auto, setAuto] = useState(true);
  const [agora, setAgora] = useState(() => Date.now());
  const [erro, setErro] = useState('');
  const [mensagem, setMensagem] = useState('');
  const requisicoes = useRef(new Set<string>());

  const carregar = useCallback(async (nome = modulo) => {
    if (requisicoes.current.has(nome)) return;
    requisicoes.current.add(nome);
    try {
      const resposta = await getRegistrosLab(nome);
      if (nome === modulo) {
        setResultado({ modulo: nome, registros: resposta.data });
        setErro('');
      }
    } catch (error) {
      if (nome === modulo) setErro(mensagemDeErro(error, 'ler os registros do Kafka'));
    } finally {
      requisicoes.current.delete(nome);
      if (nome === modulo) setCarregadoModulo(nome);
    }
  }, [modulo]);

  useEffect(() => {
    getModulosLab()
      .then(resposta => setModulos(resposta.data))
      .catch(error => setErro(mensagemDeErro(error, 'ler os módulos Kafka')));
    getEscolas()
      .then(resposta => {
        setEscolas(resposta.data);
        const primeira = resposta.data.find(escola => escola.uuid);
        if (primeira?.uuid) setEscolaUuid(primeira.uuid);
      })
      .catch(error => setErro(mensagemDeErro(error, 'carregar as escolas')));
  }, []);

  useEffect(() => {
    const inicio = window.setTimeout(() => { void carregar(modulo); }, 0);
    return () => window.clearTimeout(inicio);
  }, [modulo, carregar]);

  useEffect(() => {
    if (!auto) return undefined;
    const timer = window.setInterval(() => { void carregar(modulo); }, 5000);
    return () => window.clearInterval(timer);
  }, [auto, carregar, modulo]);

  useEffect(() => {
    const timer = window.setInterval(() => setAgora(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const recarregar = async () => {
    setRecarregando(true);
    try {
      await carregar(modulo);
    } finally {
      setRecarregando(false);
    }
  };

  const acao = async (nome: string, executar: () => Promise<string | void>) => {
    setOcupado(true);
    setErro('');
    setMensagem('');
    try {
      const retorno = await executar();
      if (retorno) setMensagem(retorno);
      await carregar(modulo);
    } catch (error) {
      setErro(mensagemDeErro(error, nome));
    } finally {
      setOcupado(false);
    }
  };

  const atual = modulos.find(item => item.nome === modulo);
  const contar = (...estados: EstadoLab[]) =>
    dados.filter(registro => estados.includes(registro.estado)).length;
  const pendentes = contar('NO_KAFKA', 'DESATUALIZADO');
  const ordenados = useMemo(
    () => [...dados].sort((a, b) => (b.criadoEm ?? 0) - (a.criadoEm ?? 0)),
    [dados],
  );
  const podeCriar = isAdmin
    && Boolean(atual?.registry.registrado && atual.registry.atualizado !== false)
    && Boolean(EXEMPLOS[modulo])
    && (!['enderecos', 'professores'].includes(modulo) || Boolean(escolaUuid));

  const columns = [
    createTableColumn<RegistroLab>({
      columnId: 'estado',
      compare: (a, b) => cmpTexto(a.estado, b.estado),
      renderHeaderCell: () => 'Situação',
      renderCell: registro => (
        <TableCellLayout>
          <Badge appearance="filled" color={ESTADO[registro.estado].cor}>
            {ESTADO[registro.estado].texto}
          </Badge>
          {registro.erro ? ` ${registro.erro}` : ''}
        </TableCellLayout>
      ),
    }),
    createTableColumn<RegistroLab>({
      columnId: 'titulo',
      compare: (a, b) => cmpTexto(a.titulo, b.titulo),
      renderHeaderCell: () => 'Registro',
      renderCell: registro => <TableCellLayout><b>{registro.titulo ?? '—'}</b></TableCellLayout>,
    }),
    createTableColumn<RegistroLab>({
      columnId: 'memoria',
      renderHeaderCell: () => 'Memória',
      renderCell: registro => (
        <TableCellLayout><Local ok={registro.naMemoria} nome="Memória" /></TableCellLayout>
      ),
    }),
    createTableColumn<RegistroLab>({
      columnId: 'kafka',
      renderHeaderCell: () => 'Kafka',
      renderCell: registro => <TableCellLayout><Local ok={registro.noKafka} nome="Kafka" /></TableCellLayout>,
    }),
    createTableColumn<RegistroLab>({
      columnId: 'postgres',
      renderHeaderCell: () => 'PostgreSQL',
      renderCell: registro => (
        <TableCellLayout>
          <Local ok={registro.noPostgres} aviso={registro.desatualizado} nome="PostgreSQL" />
        </TableCellLayout>
      ),
    }),
    createTableColumn<RegistroLab>({
      columnId: 'transferencia',
      renderHeaderCell: () => 'Transfere em',
      renderCell: registro => (
        <TableCellLayout>
          {registro.estado === 'NA_MEMORIA' && registro.transferirEm != null
            ? `${Math.max(0, Math.ceil((registro.transferirEm - agora) / 1000))} s`
            : '—'}
        </TableCellLayout>
      ),
    }),
    createTableColumn<RegistroLab>({
      columnId: 'criado',
      compare: (a, b) => cmpNumero(a.criadoEm, b.criadoEm),
      renderHeaderCell: () => 'Criado',
      renderCell: registro => <TableCellLayout>{hora(registro.criadoEm)}</TableCellLayout>,
    }),
    createTableColumn<RegistroLab>({
      columnId: 'offset',
      compare: (a, b) => cmpNumero(a.kafkaOffset, b.kafkaOffset),
      renderHeaderCell: () => 'Kafka (partição / offset / hora)',
      renderCell: registro => (
        <TableCellLayout>
          <span className={styles.mono}>
            {registro.kafkaOffset != null
              ? `${registro.kafkaPartition} / ${registro.kafkaOffset} / ${hora(registro.kafkaTimestamp)}`
              : '—'}
          </span>
        </TableCellLayout>
      ),
    }),
    createTableColumn<RegistroLab>({
      columnId: 'gravado',
      renderHeaderCell: () => 'No PostgreSQL em',
      renderCell: registro => <TableCellLayout>{hora(registro.gravadoPgEm)}</TableCellLayout>,
    }),
    createTableColumn<RegistroLab>({
      columnId: 'origem',
      renderHeaderCell: () => 'Gravado por',
      renderCell: registro => <TableCellLayout>{registro.syncOrigem ?? '—'}</TableCellLayout>,
    }),
    createTableColumn<RegistroLab>({
      columnId: 'thread',
      renderHeaderCell: () => 'Thread',
      renderCell: registro => (
        <TableCellLayout><span className={styles.mono}>{registro.thread ?? '—'}</span></TableCellLayout>
      ),
    }),
    createTableColumn<RegistroLab>({
      columnId: 'acoes',
      renderHeaderCell: () => '',
      renderCell: registro => (
        <TableCellLayout>
          {registro.estado === 'NA_MEMORIA' && (
            <Button
              size="small"
              icon={<ArrowRight20Regular />}
              disabled={!isAdmin || ocupado}
              aria-label={`Transferir agora: ${registro.titulo ?? registro.uuid}`}
              onClick={() => acao('transferir agora', async () => {
                const resposta = await adiantarLab(modulo, registro.uuid);
                if (!resposta.data.adiantado) {
                  throw new Error('O registro não está mais aguardando na memória.');
                }
              })}
            >
              Agora
            </Button>
          )}
        </TableCellLayout>
      ),
    }),
  ];

  return (
    <div className={styles.page}>
      <PageHeader
        icon={<Cloud24Regular />}
        title="Laboratório Kafka"
        subtitle="Memória → Kafka → PostgreSQL: acompanhe a transferência de cada registro"
        actions={
          <>
            <Switch label="Atualizar sozinho" checked={auto} onChange={(_, data) => setAuto(data.checked)} />
            <Button
              icon={<ArrowSync24Regular />}
              appearance="outline"
              onClick={() => { void recarregar(); }}
              disabled={ocupado || loading}
            >
              Atualizar
            </Button>
            <Button
              icon={<Add24Regular />}
              appearance="primary"
              disabled={ocupado || !podeCriar}
              onClick={() => acao('criar o registro', async () => {
                const criarExemplo = EXEMPLOS[modulo];
                if (!criarExemplo) throw new Error('Não há exemplo configurado para este módulo.');
                const resposta = await criarRegistroLab(modulo, criarExemplo(escolaUuid));
                return `Registro ${resposta.data.uuid} criado na memória; a transferência aguarda ${atual?.atrasoSegundos ?? 0} s.`;
              })}
            >
              Criar registro de teste
            </Button>
            <Button
              icon={<Database24Regular />}
              appearance="primary"
              disabled={!isAdmin || ocupado || pendentes === 0}
              onClick={() => acao('gravar no PostgreSQL', async () => {
                const resposta = await gravarPostgresLab(modulo);
                return `${resposta.data.importados} gravado(s) no PostgreSQL, ${resposta.data.ignorados} ignorado(s).`;
              })}
            >
              {ocupado ? <Spinner size="tiny" /> : `Gravar no PostgreSQL (${pendentes})`}
            </Button>
            <Button
              icon={<Delete24Regular />}
              appearance="outline"
              disabled={!isAdmin || ocupado || contar('NA_MEMORIA', 'TRANSFERINDO', 'ERRO') === 0}
              onClick={() => acao('limpar a memória', async () => {
                const resposta = await limparMemoriaLab();
                return `${resposta.data.removidos} registro(s) perdido(s) da memória.`;
              })}
            >
              Limpar memória
            </Button>
          </>
        }
      />

      <TabList selectedValue={modulo} onTabSelect={(_, data) => setModulo(String(data.value))}>
        {modulos.map(item => <Tab key={item.nome} value={item.nome}>{item.titulo}</Tab>)}
      </TabList>

      {(modulo === 'enderecos' || modulo === 'professores') && (
        <Select
          aria-label="Escola do registro de teste"
          value={escolaUuid}
          onChange={event => setEscolaUuid(event.target.value)}
        >
          <option value="">Selecione a escola relacionada</option>
          {escolas.filter(escola => escola.uuid).map(escola => (
            <option key={escola.uuid} value={escola.uuid}>{escola.nome}</option>
          ))}
        </Select>
      )}

      {erro && <MessageBar intent="error"><MessageBarBody>{erro}</MessageBarBody></MessageBar>}
      {mensagem && <MessageBar intent="success"><MessageBarBody>{mensagem}</MessageBarBody></MessageBar>}
      {!isAdmin && (
        <MessageBar intent="info">
          <MessageBarBody>Entre como professor para criar e gravar registros neste laboratório.</MessageBarBody>
        </MessageBar>
      )}

      {atual && (
        <section className={styles.schemaBox} aria-label="Schema Registry">
          <div className={styles.linha}>
            <Text weight="semibold">Schema Registry</Text>
            <Badge
              appearance="filled"
              color={atual.registry.registrado
                ? atual.registry.atualizado === false ? 'warning' : 'success'
                : 'danger'}
            >
              {atual.registry.registrado
                ? atual.registry.atualizado === false
                  ? `Schema desatualizado (id ${atual.registry.id}, versão ${atual.registry.versao})`
                  : `Registrado (id ${atual.registry.id}, versão ${atual.registry.versao})`
                : 'Não registrado'}
            </Badge>
            <Text>Subject: <b>{atual.subject}</b></Text>
            <Text>Tópico: <b>{atual.topico}</b></Text>
            <Text>Tabela: <b>{atual.tabela}</b></Text>
            <Text>Espera na memória: <b>{atual.atrasoSegundos} s</b></Text>
          </div>
          {atual.registry.erro && <Text>{atual.registry.erro}</Text>}
          <details>
            <summary>Ver o schema Avro</summary>
            <pre className={styles.codigo}>{atual.schema}</pre>
          </details>
        </section>
      )}

      <section className={styles.kpiGrid} aria-label="Resumo">
        <KpiCard
          icon={<Flash24Regular />}
          label="Na memória"
          value={contar('NA_MEMORIA', 'TRANSFERINDO')}
          tone={contar('NA_MEMORIA', 'TRANSFERINDO') > 0 ? 'warning' : 'neutral'}
        />
        <KpiCard
          icon={<Cloud24Regular />}
          label="Só no Kafka"
          value={contar('NO_KAFKA')}
          tone={contar('NO_KAFKA') > 0 ? 'warning' : 'neutral'}
        />
        <KpiCard
          icon={<Database24Regular />}
          label="No PostgreSQL"
          value={dados.filter(registro => registro.noPostgres).length}
          tone={dados.some(registro => registro.noPostgres) ? 'success' : 'neutral'}
        />
        <KpiCard
          icon={<Warning24Regular />}
          label="Desatualizados ou com erro"
          value={contar('DESATUALIZADO', 'ERRO')}
          tone={contar('DESATUALIZADO', 'ERRO') > 0 ? 'danger' : 'neutral'}
        />
      </section>

      {loading ? <Spinner label="Lendo memória, Kafka e PostgreSQL..." /> : (
        <div className={styles.tableWrap}>
          <DataGrid
            aria-label="Registros por camada"
            items={ordenados}
            columns={columns}
            sortable
            resizableColumns
          >
            <DataGridHeader>
              <DataGridRow>
                {({ renderHeaderCell }) => <DataGridHeaderCell>{renderHeaderCell()}</DataGridHeaderCell>}
              </DataGridRow>
            </DataGridHeader>
            <DataGridBody<RegistroLab>>
              {({ item, rowId }) => (
                <DataGridRow<RegistroLab> key={rowId}>
                  {({ renderCell }) => <DataGridCell>{renderCell(item)}</DataGridCell>}
                </DataGridRow>
              )}
            </DataGridBody>
          </DataGrid>
          {ordenados.length === 0 && <EmptyState message="Nenhum registro neste módulo." />}
        </div>
      )}
    </div>
  );
}

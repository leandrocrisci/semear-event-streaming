import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type ChangeEventHandler, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Badge, Button, Field, Input, MessageBar, MessageBarBody, Select, Spinner, Tab, TabList,
  Text, Textarea, makeStyles, tokens,
} from '@fluentui/react-components';
import {
  Add24Regular, ArrowSync24Regular, CalendarLtr24Regular, Call24Regular,
  Checkmark24Regular, Delete24Regular, Grid24Regular, Handshake24Regular,
  PeopleCommunity24Regular, Search24Regular, StarEmphasis24Regular,
} from '@fluentui/react-icons';
import { AppDialog } from '../components/AppDialog';
import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';
import { useFormStyles } from '../components/FormUtils';
import { useConfirm } from '../hooks/useConfirm';
import {
  createCrmInteracao, createCrmOferta, createCrmTarefa, deleteCrmInteracao, deleteCrmOferta,
  deleteCrmTarefa, getAvaliacoesCursos, getAvaliacoesQualidade, getCrmInteracoes, getCrmOfertas,
  getCrmTarefas, getCursos, getEscolas, getProfessores, updateCrmOferta, updateCrmTarefa,
} from '../services/api';
import type {
  AvaliacaoCurso, AvaliacaoQualidade, CrmInteracao, CrmOferta, CrmTarefa, Curso, Escola, Professor,
} from '../types';
import { mensagemDeErro } from '../utils/erroApi';
import { useAuth } from '../context/AuthContext';

// Abas que listam registros (têm botão "Novo registro"); as outras duas só mostram resumos.
type AbaRegistro = 'interacoes' | 'tarefas' | 'ofertas';
type AbaCrm = 'visao' | 'avaliacoes' | AbaRegistro;
type FormularioCrm = {
  escolaId: string;
  cursoId: string;
  responsavelId: string;
  tipo: CrmInteracao['tipo'];
  assunto: string;
  titulo: string;
  descricao: string;
  dataInteracao: string;
  proximoContato: string;
  dataVencimento: string;
  prioridade: CrmTarefa['prioridade'];
  valorEstimado: string;
  statusOferta: CrmOferta['status'];
  validade: string;
};

const formularioVazio: FormularioCrm = {
  escolaId: '', cursoId: '', responsavelId: '', tipo: 'reuniao', assunto: '', titulo: '',
  descricao: '', dataInteracao: '', proximoContato: '', dataVencimento: '', prioridade: 'media',
  valorEstimado: '', statusOferta: 'proposta', validade: '',
};

const useStyles = makeStyles({
  page: { padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' },
  stats: {
    display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '12px',
    '@media (max-width: 800px)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
  },
  stat: {
    display: 'flex', flexDirection: 'column', gap: '4px', padding: '16px',
    border: `1px solid ${tokens.colorNeutralStroke1}`, borderRadius: tokens.borderRadiusLarge,
    backgroundColor: tokens.colorNeutralBackground1,
  },
  filters: { display: 'flex', gap: '12px', alignItems: 'end', flexWrap: 'wrap' },
  filter: { minWidth: '220px', flex: '1 1 220px' },
  schoolGrid: {
    display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: '12px',
  },
  schoolCard: {
    display: 'flex', flexDirection: 'column', gap: '8px', padding: '14px',
    border: `1px solid ${tokens.colorNeutralStroke1}`, borderRadius: tokens.borderRadiusLarge,
    backgroundColor: tokens.colorNeutralBackground1,
  },
  schoolTop: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' },
  muted: { color: tokens.colorNeutralForeground3 },
  section: { display: 'flex', flexDirection: 'column', gap: '12px' },
  recordList: { display: 'flex', flexDirection: 'column', gap: '10px' },
  record: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px',
    padding: '14px', border: `1px solid ${tokens.colorNeutralStroke1}`,
    borderRadius: tokens.borderRadiusMedium, backgroundColor: tokens.colorNeutralBackground1,
    '@media (max-width: 600px)': { flexDirection: 'column' },
  },
  recordContent: { display: 'flex', flexDirection: 'column', gap: '5px', minWidth: 0 },
  recordActions: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', flexShrink: 0 },
  evalLinks: { display: 'flex', gap: '8px', flexWrap: 'wrap' },
  tabs: { overflowX: 'auto' }, // cinco abas não cabem em telas pequenas
  formGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', '@media (max-width: 520px)': { gridTemplateColumns: '1fr' } },
});

const formatDate = (value?: string) => value
  ? new Intl.DateTimeFormat('pt-BR').format(new Date(`${value.slice(0, 10)}T12:00:00`))
  : 'Sem data';

const mediaDe = (valores: number[]) =>
  valores.length ? valores.reduce((soma, valor) => soma + valor, 0) / valores.length : null;

const textoMedia = (rotulo: string, media: number | null, escala: number, total: number) =>
  media == null
    ? `${rotulo}: sem avaliações`
    : `${rotulo}: ${media.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} de ${escala} (${total})`;

// Avaliações sem status são antigas e contam como aprovadas (mesma regra das telas de avaliação)
const aprovada = (status?: string) => (status ?? 'APROVADA') === 'APROVADA';

const labelTipo: Record<CrmInteracao['tipo'], string> = {
  ligacao: 'Ligação', email: 'E-mail', reuniao: 'Reunião',
  visita: 'Visita', mensagem: 'Mensagem', outro: 'Outro',
};

const labelTarefa: Record<CrmTarefa['status'], string> = {
  pendente: 'Pendente', em_andamento: 'Em andamento', concluida: 'Concluída', cancelada: 'Cancelada',
};

const labelOferta: Record<CrmOferta['status'], string> = {
  rascunho: 'Rascunho', proposta: 'Proposta', em_negociacao: 'Em negociação',
  aceita: 'Aceita', recusada: 'Recusada',
};

function registroBase(escolaId: string, cursoId: string, responsavelId: string) {
  return {
    escola: { id: Number(escolaId) },
    curso: cursoId ? { id: Number(cursoId) } : null,
    responsavel: responsavelId ? { id: Number(responsavelId) } : null,
  };
}

export default function Crm() {
  const s = useStyles();
  const fs = useFormStyles();
  const { isAdmin } = useAuth();
  const { confirmar, dialog } = useConfirm();
  const [escolas, setEscolas] = useState<Escola[]>([]);
  const [cursos, setCursos] = useState<Curso[]>([]);
  const [professores, setProfessores] = useState<Professor[]>([]);
  const [interacoes, setInteracoes] = useState<CrmInteracao[]>([]);
  const [tarefas, setTarefas] = useState<CrmTarefa[]>([]);
  const [ofertas, setOfertas] = useState<CrmOferta[]>([]);
  const [avaliacoesQualidade, setAvaliacoesQualidade] = useState<AvaliacaoQualidade[]>([]);
  const [avaliacoesCursos, setAvaliacoesCursos] = useState<AvaliacaoCurso[]>([]);
  const [aba, setAba] = useState<AbaCrm>('visao');
  const navigate = useNavigate();
  const areaAbasRef = useRef<HTMLElement>(null);
  const [busca, setBusca] = useState('');
  const [escolaFiltro, setEscolaFiltro] = useState('');
  const [cursoFiltro, setCursoFiltro] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [modal, setModal] = useState(false);
  const [erro, setErro] = useState('');
  const [form, setForm] = useState(formularioVazio);

  const buscarDados = useCallback(() => Promise.all([
    getEscolas(), getCursos(), getProfessores(),
    getCrmInteracoes(), getCrmTarefas(), getCrmOfertas(),
    getAvaliacoesQualidade().catch(() => ({ data: [] as AvaliacaoQualidade[] })),
    getAvaliacoesCursos().catch(() => ({ data: [] as AvaliacaoCurso[] })),
  ]), []);

  const aplicarDados = useCallback(([es, cu, prof, inter, tar, ofe, avq, avc]: Awaited<ReturnType<typeof buscarDados>>) => {
    setEscolas(es.data);
    setCursos(cu.data);
    setProfessores(prof.data);
    setInteracoes(inter.data);
    setTarefas(tar.data);
    setOfertas(ofe.data);
    setAvaliacoesQualidade(avq.data);
    setAvaliacoesCursos(avc.data);
  }, []);

  const carregar = () => {
    setCarregando(true);
    setErro('');
    return buscarDados()
      .then(aplicarDados)
      .catch(e => setErro(mensagemDeErro(e, 'carregar os dados do CRM')))
      .finally(() => setCarregando(false));
  };

  useEffect(() => {
    let ativo = true;
    void buscarDados()
      .then(dados => { if (ativo) aplicarDados(dados); })
      .catch(e => { if (ativo) setErro(mensagemDeErro(e, 'carregar os dados do CRM')); })
      .finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, [aplicarDados, buscarDados]);

  const atualizar = () => {
    void carregar();
  };

  const escolasVisiveis = useMemo(() => {
    const termo = busca.trim().toLocaleLowerCase('pt-BR');
    return escolas.filter(escola => {
      const tipoOk = !cursoFiltro || cursos.some(curso =>
        curso.escola?.id === escola.id && String(curso.id) === cursoFiltro);
      const termoOk = !termo || `${escola.nome} ${escola.tipo} ${escola.email ?? ''}`
        .toLocaleLowerCase('pt-BR').includes(termo);
      return tipoOk && termoOk;
    });
  }, [busca, cursoFiltro, cursos, escolas]);

  const corresponde = (escola: Escola, curso?: Curso, texto?: string) => {
    if (escolaFiltro && String(escola.id) !== escolaFiltro) return false;
    if (cursoFiltro && String(curso?.id ?? '') !== cursoFiltro) return false;
    const termo = busca.trim().toLocaleLowerCase('pt-BR');
    return !termo || `${escola.nome} ${curso?.nome ?? ''} ${texto ?? ''}`
      .toLocaleLowerCase('pt-BR').includes(termo);
  };

  const interacoesVisiveis = interacoes.filter(item => corresponde(item.escola, item.curso, `${item.assunto} ${item.descricao ?? ''}`));
  const tarefasVisiveis = tarefas.filter(item => corresponde(item.escola, item.curso, `${item.titulo} ${item.descricao ?? ''}`));
  const ofertasVisiveis = ofertas.filter(item => corresponde(item.escola, item.curso, `${item.titulo} ${item.descricao ?? ''}`));
  const tarefasAbertas = tarefas.filter(item => item.status === 'pendente' || item.status === 'em_andamento').length;
  const ofertasAbertas = ofertas.filter(item => item.status === 'proposta' || item.status === 'em_negociacao').length;

  const escolasAvaliacao = escolaFiltro
    ? escolas.filter(escola => String(escola.id) === escolaFiltro)
    : escolasVisiveis;
  const resumoAvaliacoes = escolasAvaliacao.map(escola => {
    const daEscola = avaliacoesQualidade.filter(item => item.escola?.id === escola.id && aprovada(item.status));
    const dosCursos = avaliacoesCursos.filter(item => item.curso?.escola?.id === escola.id && aprovada(item.status));
    return {
      escola,
      qualidade: mediaDe(daEscola.map(item => item.nota)), totalQualidade: daEscola.length,
      cursos: mediaDe(dosCursos.map(item => item.nota)), totalCursos: dosCursos.length,
    };
  });

  // Escolher uma escola leva direto às interações dela, em vez de só mudar um filtro fora da tela
  const verRegistrosDaEscola = (escolaId: number) => {
    const id = String(escolaId);
    if (id === escolaFiltro) { setEscolaFiltro(''); return; }
    setEscolaFiltro(id);
    setAba('interacoes');
    requestAnimationFrame(() => areaAbasRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const abrirNova = () => {
    setErro('');
    setForm({
      ...formularioVazio,
      escolaId: escolaFiltro || (escolas[0] ? String(escolas[0].id) : ''),
    });
    setModal(true);
  };

  const fecharModal = () => {
    setModal(false);
    setSalvando(false);
  };

  const alterarCampo = (campo: keyof FormularioCrm) =>
    (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm(atual => ({ ...atual, [campo]: event.target.value }));

  const salvar = async (event: FormEvent) => {
    event.preventDefault();
    setSalvando(true);
    setErro('');
    try {
      const base = registroBase(form.escolaId, form.cursoId, form.responsavelId);
      if (aba === 'interacoes') {
        await createCrmInteracao({
          ...base, tipo: form.tipo, assunto: form.assunto, descricao: form.descricao || null,
          dataInteracao: form.dataInteracao || undefined, proximoContato: form.proximoContato || null,
        });
      } else if (aba === 'tarefas') {
        await createCrmTarefa({
          ...base, titulo: form.titulo, descricao: form.descricao || null,
          prioridade: form.prioridade, status: 'pendente',
          dataVencimento: form.dataVencimento || null,
        });
      } else if (aba === 'ofertas') {
        await createCrmOferta({
          escola: base.escola, curso: base.curso,
          titulo: form.titulo, descricao: form.descricao || null,
          valorEstimado: form.valorEstimado ? Number(form.valorEstimado) : null,
          status: form.statusOferta, validade: form.validade || null,
        });
      }
      fecharModal();
      await carregar();
    } catch (e) {
      setErro(mensagemDeErro(e, 'salvar o registro do CRM'));
    } finally {
      setSalvando(false);
    }
  };

  const excluir = async (tipo: AbaRegistro, id: number) => {
    if (!(await confirmar('Deseja excluir este registro do CRM?'))) return;
    setErro('');
    try {
      if (tipo === 'interacoes') await deleteCrmInteracao(id);
      else if (tipo === 'tarefas') await deleteCrmTarefa(id);
      else await deleteCrmOferta(id);
      await carregar();
    } catch (e) {
      setErro(mensagemDeErro(e, 'excluir o registro do CRM'));
    }
  };

  const concluirTarefa = async (item: CrmTarefa) => {
    setErro('');
    try {
      await updateCrmTarefa(item.id, {
        ...registroBase(String(item.escola.id), item.curso ? String(item.curso.id) : '', item.responsavel ? String(item.responsavel.id) : ''),
        titulo: item.titulo, descricao: item.descricao ?? null, prioridade: item.prioridade,
        status: 'concluida', dataVencimento: item.dataVencimento ?? null,
      });
      await carregar();
    } catch (e) {
      setErro(mensagemDeErro(e, 'concluir a tarefa'));
    }
  };

  const atualizarStatusOferta = async (item: CrmOferta, status: CrmOferta['status']) => {
    setErro('');
    try {
      await updateCrmOferta(item.id, {
        escola: { id: item.escola.id },
        curso: item.curso ? { id: item.curso.id } : null,
        titulo: item.titulo, descricao: item.descricao ?? null,
        valorEstimado: item.valorEstimado ?? null, status, validade: item.validade ?? null,
      });
      await carregar();
    } catch (e) {
      setErro(mensagemDeErro(e, 'atualizar a oferta'));
    }
  };

  const escolaOptions = escolasFiltroOptions(escolasVisiveis, escolaFiltro, escolas);
  const cursosOptions = cursosFiltroOptions(cursos, escolaFiltro);

  const abaDeRegistro = aba === 'interacoes' || aba === 'tarefas' || aba === 'ofertas';

  return (
    <div className={s.page}>
      <PageHeader
        icon={<PeopleCommunity24Regular />}
        title="CRM Educacional"
        subtitle="Relacionamento, acompanhamento e oportunidades das escolas e cursos."
        actions={<Button appearance="subtle" icon={<ArrowSync24Regular />} onClick={atualizar}>Atualizar</Button>}
      />

      {erro && <MessageBar intent="error"><MessageBarBody>{erro}</MessageBarBody></MessageBar>}

      <div className={s.filters}>
        <Field className={s.filter} label="Buscar escola, curso ou registro">
          <Input
            contentBefore={<Search24Regular />}
            value={busca}
            onChange={event => setBusca(event.target.value)}
            placeholder="Nome, assunto ou descrição"
          />
        </Field>
        <Field className={s.filter} label="Filtrar por escola">
          <Select value={escolaFiltro} onChange={event => setEscolaFiltro(event.target.value)}>
            <option value="">Todas as escolas</option>
            {escolaOptions.map(escola => <option key={escola.id} value={escola.id}>{escola.nome}</option>)}
          </Select>
        </Field>
        <Field className={s.filter} label="Filtrar por curso">
          <Select value={cursoFiltro} onChange={event => setCursoFiltro(event.target.value)}>
            <option value="">Todos os cursos</option>
            {cursosOptions.map(curso => <option key={curso.id} value={curso.id}>{curso.nome}</option>)}
          </Select>
        </Field>
      </div>

      <section ref={areaAbasRef} className={s.section} aria-label="Áreas do CRM">
        <div className={s.tabs}>
          <TabList selectedValue={aba} onTabSelect={(_, data) => setAba(data.value as AbaCrm)}>
            <Tab value="visao" icon={<Grid24Regular />}>Visão geral</Tab>
            <Tab value="interacoes" icon={<Call24Regular />}>Interações</Tab>
            <Tab value="tarefas" icon={<CalendarLtr24Regular />}>Acompanhamentos</Tab>
            <Tab value="ofertas" icon={<Handshake24Regular />}>Ofertas e parcerias</Tab>
            <Tab value="avaliacoes" icon={<StarEmphasis24Regular />}>Avaliações</Tab>
          </TabList>
        </div>

        {aba === 'visao' && (
          <>
            <div className={s.stats}>
              <div className={s.stat}><Text className={s.muted}>Escolas acompanhadas</Text><Text size={500} weight="semibold">{escolas.length}</Text></div>
              <div className={s.stat}><Text className={s.muted}>Interações registradas</Text><Text size={500} weight="semibold">{interacoes.length}</Text></div>
              <div className={s.stat}><Text className={s.muted}>Acompanhamentos em aberto</Text><Text size={500} weight="semibold">{tarefasAbertas}</Text></div>
              <div className={s.stat}><Text className={s.muted}>Ofertas em andamento</Text><Text size={500} weight="semibold">{ofertasAbertas}</Text></div>
            </div>

            <Text id="crm-escolas-title" size={400} weight="semibold">Contas educacionais</Text>
            {carregando ? <Spinner label="Carregando CRM..." /> : escolasVisiveis.length === 0 ? (
              <EmptyState message="Nenhuma escola corresponde aos filtros." />
            ) : (
              <div className={s.schoolGrid} role="group" aria-labelledby="crm-escolas-title">
                {escolasVisiveis.map(escola => {
                  const totalCursos = cursos.filter(curso => curso.escola?.id === escola.id).length;
                  const selecionada = String(escola.id) === escolaFiltro;
                  return (
                    <article className={s.schoolCard} key={escola.id}>
                      <div className={s.schoolTop}>
                        <Text weight="semibold">{escola.nome}</Text>
                        <Badge appearance="tint">{escola.tipo}</Badge>
                      </div>
                      <Text size={200} className={s.muted}>{escola.email || escola.telefone || 'Sem contato cadastrado'}</Text>
                      <Text size={200}>{totalCursos} {totalCursos === 1 ? 'curso associado' : 'cursos associados'}</Text>
                      <Button
                        size="small"
                        appearance={selecionada ? 'primary' : 'secondary'}
                        onClick={() => verRegistrosDaEscola(escola.id)}
                      >
                        {selecionada ? 'Remover filtro da escola' : 'Ver registros desta escola'}
                      </Button>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}

        {abaDeRegistro && (
          <>
            <div className={s.recordActions}>
              <Text className={s.muted}>
                {escolaFiltro ? `Exibindo registros de ${escolas.find(escola => String(escola.id) === escolaFiltro)?.nome ?? 'escola selecionada'}` : 'Exibindo registros de todas as escolas'}
              </Text>
              {isAdmin && <Button appearance="primary" icon={<Add24Regular />} onClick={abrirNova}>Novo registro</Button>}
            </div>

            {carregando ? <Spinner label="Carregando registros..." /> : (
              <div className={s.recordList}>
                {aba === 'interacoes' && interacoesVisiveis.map(item => (
                  <article className={s.record} key={item.id}>
                    <div className={s.recordContent}>
                      <Text weight="semibold">{item.assunto}</Text>
                      <Text size={200} className={s.muted}>
                        {item.escola.nome}{item.curso ? ` · ${item.curso.nome}` : ''} · {labelTipo[item.tipo]} · {formatDate(item.dataInteracao)}
                      </Text>
                      {item.descricao && <Text>{item.descricao}</Text>}
                      {item.proximoContato && <Text size={200}>Próximo contato: {formatDate(item.proximoContato)}</Text>}
                    </div>
                    {isAdmin && <Button appearance="subtle" icon={<Delete24Regular />} aria-label={`Excluir interação ${item.assunto}`} onClick={() => void excluir('interacoes', item.id)} />}
                  </article>
                ))}

                {aba === 'tarefas' && tarefasVisiveis.map(item => (
                  <article className={s.record} key={item.id}>
                    <div className={s.recordContent}>
                      <Text weight="semibold">{item.titulo}</Text>
                      <Text size={200} className={s.muted}>
                        {item.escola.nome}{item.curso ? ` · ${item.curso.nome}` : ''} · Prazo: {formatDate(item.dataVencimento)}
                      </Text>
                      {item.descricao && <Text>{item.descricao}</Text>}
                    </div>
                    <div className={s.recordActions}>
                      <Badge color={item.status === 'concluida' ? 'success' : item.prioridade === 'alta' ? 'danger' : 'warning'}>
                        {labelTarefa[item.status]} · {item.prioridade}
                      </Badge>
                      {isAdmin && item.status !== 'concluida' && item.status !== 'cancelada' && (
                        <Button size="small" appearance="secondary" icon={<Checkmark24Regular />} onClick={() => void concluirTarefa(item)}>Concluir</Button>
                      )}
                      {isAdmin && <Button appearance="subtle" icon={<Delete24Regular />} aria-label={`Excluir tarefa ${item.titulo}`} onClick={() => void excluir('tarefas', item.id)} />}
                    </div>
                  </article>
                ))}

                {aba === 'ofertas' && ofertasVisiveis.map(item => (
                  <article className={s.record} key={item.id}>
                    <div className={s.recordContent}>
                      <Text weight="semibold">{item.titulo}</Text>
                      <Text size={200} className={s.muted}>
                        {item.escola.nome}{item.curso ? ` · ${item.curso.nome}` : ''} · Validade: {formatDate(item.validade)}
                      </Text>
                      {item.descricao && <Text>{item.descricao}</Text>}
                      {item.valorEstimado != null && <Text size={200}>Valor estimado: {item.valorEstimado.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</Text>}
                    </div>
                    <div className={s.recordActions}>
                      {isAdmin ? (
                        <Select
                          aria-label={`Situação da oferta ${item.titulo}`}
                          value={item.status}
                          onChange={event => void atualizarStatusOferta(item, event.target.value as CrmOferta['status'])}
                        >
                          {Object.entries(labelOferta).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                        </Select>
                      ) : <Badge>{labelOferta[item.status]}</Badge>}
                      {isAdmin && <Button appearance="subtle" icon={<Delete24Regular />} aria-label={`Excluir oferta ${item.titulo}`} onClick={() => void excluir('ofertas', item.id)} />}
                    </div>
                  </article>
                ))}

                {aba === 'interacoes' && interacoesVisiveis.length === 0 && <EmptyState message="Nenhuma interação encontrada." />}
                {aba === 'tarefas' && tarefasVisiveis.length === 0 && <EmptyState message="Nenhum acompanhamento encontrado." />}
                {aba === 'ofertas' && ofertasVisiveis.length === 0 && <EmptyState message="Nenhuma oferta encontrada." />}
              </div>
            )}
          </>
        )}

        {aba === 'avaliacoes' && (carregando ? <Spinner label="Carregando avaliações..." /> : (
          <div className={s.recordList}>
            <div className={s.evalLinks}>
              <Button appearance="secondary" onClick={() => navigate('/av-qualidade')}>Abrir Avaliações das Escolas</Button>
              <Button appearance="secondary" onClick={() => navigate('/av-cursos')}>Abrir Avaliações dos Cursos</Button>
            </div>
            <Text size={200} className={s.muted}>
              Médias das avaliações aprovadas, entre parênteses o total. Escolas: nota de 1 a 5. Cursos: nota de 0 a 10.
            </Text>
            {resumoAvaliacoes.length === 0 ? <EmptyState message="Nenhuma escola corresponde aos filtros." /> : resumoAvaliacoes.map(resumo => (
              <article className={s.record} key={resumo.escola.id}>
                <div className={s.recordContent}>
                  <Text weight="semibold">{resumo.escola.nome}</Text>
                  <Text size={200} className={s.muted}>{resumo.escola.tipo}</Text>
                </div>
                <div className={s.recordActions}>
                  <Badge appearance="tint" color="informative">{textoMedia('Escola', resumo.qualidade, 5, resumo.totalQualidade)}</Badge>
                  <Badge appearance="tint" color="informative">{textoMedia('Cursos', resumo.cursos, 10, resumo.totalCursos)}</Badge>
                </div>
              </article>
            ))}
          </div>
        ))}
      </section>

      <AppDialog
        open={modal}
        title={aba === 'interacoes' ? 'Registrar interação' : aba === 'tarefas' ? 'Criar acompanhamento' : 'Criar oferta ou parceria'}
        onClose={fecharModal}
      >
        {erro && <MessageBar intent="error"><MessageBarBody>{erro}</MessageBarBody></MessageBar>}
        <form onSubmit={salvar}>
          <div className={fs.formGrid}>
            <Field label="Escola *" required style={{ gridColumn: '1 / -1' }}>
              <Select required value={form.escolaId} onChange={alterarCampo('escolaId') as ChangeEventHandler<HTMLSelectElement>}>
                <option value="">Selecione uma escola</option>
                {escolas.map(escola => <option key={escola.id} value={escola.id}>{escola.nome}</option>)}
              </Select>
            </Field>
            <Field label="Curso relacionado">
              <Select value={form.cursoId} onChange={alterarCampo('cursoId') as ChangeEventHandler<HTMLSelectElement>}>
                <option value="">Sem curso específico</option>
                {cursos.filter(curso => !form.escolaId || curso.escola?.id === Number(form.escolaId))
                  .map(curso => <option key={curso.id} value={curso.id}>{curso.nome}</option>)}
              </Select>
            </Field>
            {aba !== 'ofertas' && (
              <Field label="Responsável">
                <Select value={form.responsavelId} onChange={alterarCampo('responsavelId') as ChangeEventHandler<HTMLSelectElement>}>
                  <option value="">Não atribuído</option>
                  {professores.map(professor => <option key={professor.id} value={professor.id}>{professor.nome}</option>)}
                </Select>
              </Field>
            )}

            {aba === 'interacoes' ? (
              <>
                <Field label="Tipo de interação *" required>
                  <Select required value={form.tipo} onChange={alterarCampo('tipo') as ChangeEventHandler<HTMLSelectElement>}>
                    {Object.entries(labelTipo).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </Select>
                </Field>
                <Field label="Data e hora">
                  <Input type="datetime-local" value={form.dataInteracao} onChange={alterarCampo('dataInteracao')} />
                </Field>
                <Field label="Assunto *" required style={{ gridColumn: '1 / -1' }}>
                  <Input required maxLength={160} value={form.assunto} onChange={alterarCampo('assunto')} />
                </Field>
                <Field label="Próximo contato">
                  <Input type="date" value={form.proximoContato} onChange={alterarCampo('proximoContato')} />
                </Field>
              </>
            ) : aba === 'tarefas' ? (
              <>
                <Field label="Título *" required style={{ gridColumn: '1 / -1' }}>
                  <Input required maxLength={160} value={form.titulo} onChange={alterarCampo('titulo')} />
                </Field>
                <Field label="Prioridade">
                  <Select value={form.prioridade} onChange={alterarCampo('prioridade') as ChangeEventHandler<HTMLSelectElement>}>
                    <option value="baixa">Baixa</option><option value="media">Média</option><option value="alta">Alta</option>
                  </Select>
                </Field>
                <Field label="Prazo">
                  <Input type="date" value={form.dataVencimento} onChange={alterarCampo('dataVencimento')} />
                </Field>
              </>
            ) : (
              <>
                <Field label="Título *" required style={{ gridColumn: '1 / -1' }}>
                  <Input required maxLength={160} value={form.titulo} onChange={alterarCampo('titulo')} />
                </Field>
                <Field label="Valor estimado (R$)">
                  <Input type="number" min="0" step="0.01" value={form.valorEstimado} onChange={alterarCampo('valorEstimado')} />
                </Field>
                <Field label="Validade">
                  <Input type="date" value={form.validade} onChange={alterarCampo('validade')} />
                </Field>
                <Field label="Situação">
                  <Select value={form.statusOferta} onChange={alterarCampo('statusOferta') as ChangeEventHandler<HTMLSelectElement>}>
                    {Object.entries(labelOferta).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </Select>
                </Field>
              </>
            )}

            <Field label="Descrição" style={{ gridColumn: '1 / -1' }}>
              <Textarea rows={3} maxLength={2000} value={form.descricao} onChange={alterarCampo('descricao') as ChangeEventHandler<HTMLTextAreaElement>} />
            </Field>
          </div>
          <div className={fs.actions}>
            <Button appearance="secondary" onClick={fecharModal}>Cancelar</Button>
            <Button appearance="primary" type="submit" disabled={salvando || !form.escolaId}>
              {salvando ? <Spinner size="tiny" /> : 'Salvar registro'}
            </Button>
          </div>
        </form>
      </AppDialog>
      {dialog}
    </div>
  );
}

function escolasFiltroOptions(escolasVisiveis: Escola[], filtro: string, todas: Escola[]) {
  return filtro && !escolasVisiveis.some(escola => String(escola.id) === filtro)
    ? [...escolasVisiveis, ...todas.filter(escola => String(escola.id) === filtro)]
    : escolasVisiveis;
}

function cursosFiltroOptions(cursos: Curso[], escolaId: string) {
  return escolaId ? cursos.filter(curso => curso.escola?.id === Number(escolaId)) : cursos;
}

import React, { useEffect, useState } from 'react';
import {
  makeStyles, tokens, Button, Input, Field, Select, Textarea,
  DataGrid, DataGridHeader, DataGridHeaderCell, DataGridBody, DataGridRow, DataGridCell,
  TableCellLayout, createTableColumn, Spinner, MessageBar, MessageBarBody,
  Badge, Tooltip,
} from '@fluentui/react-components';
import { Add24Regular, Edit24Regular, Delete24Regular, ClipboardTaskAdd24Regular, Checkmark24Regular, ArrowReply24Regular } from '@fluentui/react-icons';
import { getAvaliacoesCursos, getAvaliacoesCursosGestao, createAvaliacaoCurso, updateAvaliacaoCurso, deleteAvaliacaoCurso, decidirAvaliacaoCurso, getCursos } from '../services/api';
import type { AvaliacaoCurso, Curso } from '../types';
import { AppDialog } from '../components/AppDialog';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/EmptyState';
import { useConfirm } from '../hooks/useConfirm';
import { cmpNumero, cmpTexto } from '../utils/tableSort';
import { useFormStyles } from '../components/FormUtils';
import { useAuth } from '../context/AuthContext';
import { mensagemDeErro } from '../utils/erroApi';

const useStyles = makeStyles({
  page: { padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' },
  tableWrap: { border: `1px solid ${tokens.colorNeutralStroke1}`, borderRadius: tokens.borderRadiusMedium, overflow: 'hidden' },
  actionCell: { display: 'flex', gap: '6px' },
  nota: { minWidth: '40px', justifyContent: 'center' }, // badges de largura igual, não importa o dígito
});

const empty = {
  nota: '', observacao: '', dataAvaliacao: '', cursoId: '',
  relevanciaConteudo: '', didaticaApoioDocente: '', materiaisAcessibilidade: '',
  avaliacaoFeedback: '', aplicacaoPratica: '',
};
const rotuloStatus = (status?: AvaliacaoCurso['status']) =>
  ({ PENDENTE: 'Pendente', APROVADA: 'Aprovada', DEVOLVIDA: 'Devolvida para correção' }[status ?? 'APROVADA']);

export default function AvaliacaoCursoPage() {
  const s = useStyles();
  const fs = useFormStyles();
  const { isAdmin } = useAuth();
  const { confirmar, dialog } = useConfirm();
  const [avaliacoes, setAvaliacoes] = useState<AvaliacaoCurso[]>([]);
  const [cursos,     setCursos]     = useState<Curso[]>([]);
  const [loading,    setLoading]    = useState(true);
  const [error,      setError]      = useState('');
  const [modal,      setModal]      = useState(false);
  const [form,       setForm]       = useState(empty);
  const [editId,     setEditId]     = useState<number | null>(null);
  const [saving,     setSaving]     = useState(false);
  const [decisao, setDecisao] = useState<{ id: number; status: 'APROVADA' | 'DEVOLVIDA' } | null>(null);
  const [justificativa, setJustificativa] = useState('');
  const [decidindo, setDecidindo] = useState(false);

  const load = () => {
    setLoading(true);
    Promise.all([isAdmin ? getAvaliacoesCursosGestao() : getAvaliacoesCursos(), getCursos()])
      .then(([av, cu]) => { setAvaliacoes(av.data); setCursos(cu.data); })
      .catch((e) => setError(mensagemDeErro(e, 'carregar as avaliações e os cursos')))
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, [isAdmin]);

  const openNew  = () => { setForm(empty); setEditId(null); setError(''); setModal(true); };
  const openEdit = (a: AvaliacaoCurso) => {
    setForm({ 
      nota: String(a.nota), 
      observacao: a.observacao ?? '', 
      dataAvaliacao: a.dataAvaliacao ?? '', 
      cursoId: String(a.curso?.id ?? ''),
      relevanciaConteudo: a.relevanciaConteudo == null ? '' : String(a.relevanciaConteudo),
      didaticaApoioDocente: a.didaticaApoioDocente == null ? '' : String(a.didaticaApoioDocente),
      materiaisAcessibilidade: a.materiaisAcessibilidade == null ? '' : String(a.materiaisAcessibilidade),
      avaliacaoFeedback: a.avaliacaoFeedback == null ? '' : String(a.avaliacaoFeedback),
      aplicacaoPratica: a.aplicacaoPratica == null ? '' : String(a.aplicacaoPratica),
    });
    setEditId(a.id); setError(''); setModal(true);
  };
  const closeModal = () => { setModal(false); setError(''); setSaving(false); };

  const abrirDecisao = (id: number, status: 'APROVADA' | 'DEVOLVIDA') => {
    setDecisao({ id, status });
    setJustificativa('');
    setError('');
  };

  const enviarDecisao = async () => {
    if (!decisao || !justificativa.trim()) return;
    setDecidindo(true);
    try {
      await decidirAvaliacaoCurso(decisao.id, decisao.status, justificativa.trim());
      setDecisao(null);
      load();
    } catch (e) {
      setError(mensagemDeErro(e, 'registrar a decisão da avaliação'));
    } finally {
      setDecidindo(false);
    }
  };

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault(); setError(''); setSaving(true);
    
    // Payload limpo sem objetos complexos internos para bater com o DTO do Back
    const payload = { 
      nota: Number(form.nota), 
      observacao: form.observacao || null, 
      dataAvaliacao: form.dataAvaliacao || null,
      relevanciaConteudo: form.relevanciaConteudo ? Number(form.relevanciaConteudo) : null,
      didaticaApoioDocente: form.didaticaApoioDocente ? Number(form.didaticaApoioDocente) : null,
      materiaisAcessibilidade: form.materiaisAcessibilidade ? Number(form.materiaisAcessibilidade) : null,
      avaliacaoFeedback: form.avaliacaoFeedback ? Number(form.avaliacaoFeedback) : null,
      aplicacaoPratica: form.aplicacaoPratica ? Number(form.aplicacaoPratica) : null,
    };

    try {
      if (editId) {
        await updateAvaliacaoCurso(editId, payload);
      } else {
        await createAvaliacaoCurso(Number(form.cursoId), payload);
      }
      closeModal(); 
      load();
    } catch (e) { 
      setError(mensagemDeErro(e, 'salvar a avaliação do curso')); 
    } finally { 
      setSaving(false); 
    }
  };

  const handleDelete = async (id: number) => {
    if (!(await confirmar('Deseja realmente excluir esta avaliação?'))) return;
    setError('');
    try {
      await deleteAvaliacaoCurso(id);
      load();
    } catch (e) {
      setError(mensagemDeErro(e, 'excluir a avaliação'));
    }
  };

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }));

  const notaBadge = (n: number) => {
    if (n >= 7) return <Badge className={s.nota} appearance="filled" color="success">{n}</Badge>;
    if (n >= 5) return <Badge className={s.nota} appearance="filled" color="warning">{n}</Badge>;
    return <Badge className={s.nota} appearance="filled" color="danger">{n}</Badge>;
  };

  const columns = [
    createTableColumn<AvaliacaoCurso>({ columnId: 'curso', compare: (a, b) => cmpTexto(a.curso?.nome, b.curso?.nome),   renderHeaderCell: () => 'Curso',        renderCell: i => <TableCellLayout description={i.curso?.escola?.nome}>{i.curso?.nome ?? '—'}</TableCellLayout> }),
    createTableColumn<AvaliacaoCurso>({ columnId: 'nota', compare: (a, b) => cmpNumero(a.nota, b.nota),    renderHeaderCell: () => 'Nota',         renderCell: i => <TableCellLayout>{notaBadge(i.nota)}</TableCellLayout> }),
    createTableColumn<AvaliacaoCurso>({ columnId: 'data', compare: (a, b) => cmpTexto(a.dataAvaliacao, b.dataAvaliacao),    renderHeaderCell: () => 'Data',         renderCell: i => <TableCellLayout>{i.dataAvaliacao ?? '—'}</TableCellLayout> }),
    createTableColumn<AvaliacaoCurso>({ columnId: 'obs',     renderHeaderCell: () => 'Observação',   renderCell: i => <TableCellLayout>{i.observacao ?? '—'}</TableCellLayout> }),
    createTableColumn<AvaliacaoCurso>({ columnId: 'status', renderHeaderCell: () => 'Situação',
      renderCell: i => <TableCellLayout><Badge color={i.status === 'APROVADA' ? 'success' : i.status === 'DEVOLVIDA' ? 'danger' : 'warning'}>{rotuloStatus(i.status)}</Badge></TableCellLayout> }),
    createTableColumn<AvaliacaoCurso>({ columnId: 'decisao', renderHeaderCell: () => 'Justificativa / responsável',
      renderCell: i => <TableCellLayout>{i.justificativaDecisao ? `${i.justificativaDecisao} · Professor #${i.decididoPorProfessorId ?? '—'}` : '—'}</TableCellLayout> }),
    ...(isAdmin ? [createTableColumn<AvaliacaoCurso>({ columnId: 'acoes', renderHeaderCell: () => 'Ações',
      renderCell: i => (
        <TableCellLayout>
          <div className={s.actionCell}>
            {(i.status === 'PENDENTE' || i.status === 'DEVOLVIDA') && <Tooltip content={i.status === 'DEVOLVIDA' ? 'Corrigir e reenviar' : 'Editar avaliação'} relationship="label"><Button icon={<Edit24Regular />} appearance="subtle" size="small" onClick={() => openEdit(i)} /></Tooltip>}
            {i.status === 'PENDENTE' && <>
              <Tooltip content="Aprovar" relationship="label"><Button icon={<Checkmark24Regular />} appearance="subtle" size="small" onClick={() => abrirDecisao(i.id, 'APROVADA')} /></Tooltip>
              <Tooltip content="Devolver para correção" relationship="label"><Button icon={<ArrowReply24Regular />} appearance="subtle" size="small" onClick={() => abrirDecisao(i.id, 'DEVOLVIDA')} /></Tooltip>
            </>}
            <Tooltip content="Excluir" relationship="label"><Button icon={<Delete24Regular />} appearance="subtle" size="small" onClick={() => handleDelete(i.id)} /></Tooltip>
          </div>
        </TableCellLayout>
      ),
    })] : []),
  ];

  return (
    <div className={s.page}>
      <PageHeader
        icon={<ClipboardTaskAdd24Regular />}
        title="Avaliações dos Cursos"
        subtitle="Notas de 0 a 10 para cada curso."
        actions={isAdmin && <Button appearance="primary" icon={<Add24Regular />} onClick={openNew}>Nova Avaliação</Button>}
      />
      {error && !modal && <MessageBar intent="error"><MessageBarBody>{error}</MessageBarBody></MessageBar>}
      {loading ? <Spinner label="Carregando..." /> : (
        <div className={s.tableWrap}>
          <DataGrid
            items={avaliacoes}
            columns={columns}
            sortable
            resizableColumns
            columnSizingOptions={{
              curso:   { defaultWidth: 240, minWidth: 160 },
              nota:    { defaultWidth: 100, minWidth: 80 },
              data:    { defaultWidth: 130, minWidth: 110 },
              obs:     { minWidth: 240 },
              status:  { defaultWidth: 170, minWidth: 160 },
              decisao: { minWidth: 240 },
              acoes:   { defaultWidth: 140, minWidth: 120 },
            }}
          >
            <DataGridHeader><DataGridRow>{({ renderHeaderCell }) => <DataGridHeaderCell>{renderHeaderCell()}</DataGridHeaderCell>}</DataGridRow></DataGridHeader>
            <DataGridBody<AvaliacaoCurso>>{({ item, rowId }) => <DataGridRow<AvaliacaoCurso> key={rowId}>{({ renderCell }) => <DataGridCell>{renderCell(item)}</DataGridCell>}</DataGridRow>}</DataGridBody>
          </DataGrid>
          {avaliacoes.length === 0 && <EmptyState message="Nenhuma avaliação de curso cadastrada." />}
        </div>
      )}
      <AppDialog open={modal} title={editId ? 'Editar Avaliação de Curso' : 'Nova Avaliação de Curso'} onClose={closeModal}>
        {error && <MessageBar intent="error"><MessageBarBody>{error}</MessageBarBody></MessageBar>}
        <form onSubmit={handleSubmit}>
          <div className={fs.formGrid}>
            <Field label="Curso *" required style={{ gridColumn: '1 / -1' }}>
              <Select required value={form.cursoId} disabled={!!editId} onChange={set('cursoId') as React.ChangeEventHandler<HTMLSelectElement>}>
                <option value="">Selecione...</option>
                {cursos.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
              </Select>
            </Field>
            <Field label="Nota (0–10) *" required>
              <Input required type="number" min="0" max="10" step="0.1" value={form.nota} onChange={set('nota')} />
            </Field>
            <Field label="Data da Avaliação">
              <Input type="date" value={form.dataAvaliacao} onChange={set('dataAvaliacao')} />
            </Field>
            <Field label="Relevância do conteúdo (0–10)">
              <Input type="number" min="0" max="10" step="0.1" value={form.relevanciaConteudo} onChange={set('relevanciaConteudo')} />
            </Field>
            <Field label="Didática e apoio docente (0–10)">
              <Input type="number" min="0" max="10" step="0.1" value={form.didaticaApoioDocente} onChange={set('didaticaApoioDocente')} />
            </Field>
            <Field label="Materiais e acessibilidade (0–10)">
              <Input type="number" min="0" max="10" step="0.1" value={form.materiaisAcessibilidade} onChange={set('materiaisAcessibilidade')} />
            </Field>
            <Field label="Avaliação e feedback (0–10)">
              <Input type="number" min="0" max="10" step="0.1" value={form.avaliacaoFeedback} onChange={set('avaliacaoFeedback')} />
            </Field>
            <Field label="Aplicação prática (0–10)">
              <Input type="number" min="0" max="10" step="0.1" value={form.aplicacaoPratica} onChange={set('aplicacaoPratica')} />
            </Field>
            <Field label="Observação" style={{ gridColumn: '1 / -1' }}>
              <Textarea rows={3} value={form.observacao} onChange={set('observacao') as React.ChangeEventHandler<HTMLTextAreaElement>} />
            </Field>
          </div>
          <div className={fs.actions}>
            <Button appearance="secondary" onClick={closeModal}>Cancelar</Button>
            <Button appearance="primary" type="submit" disabled={saving}>{saving ? <Spinner size="tiny" /> : 'Salvar'}</Button>
          </div>
        </form>
      </AppDialog>
      <AppDialog open={decisao !== null} title={decisao?.status === 'APROVADA' ? 'Aprovar avaliação' : 'Devolver para correção'} onClose={() => setDecisao(null)}>
        <Field label="Justificativa da decisão *" required>
          <Textarea rows={4} maxLength={1000} value={justificativa} onChange={e => setJustificativa(e.target.value)} />
        </Field>
        <div className={fs.actions}>
          <Button appearance="secondary" onClick={() => setDecisao(null)}>Cancelar</Button>
          <Button appearance="primary" disabled={!justificativa.trim() || decidindo} onClick={enviarDecisao}>{decidindo ? <Spinner size="tiny" /> : 'Registrar decisão'}</Button>
        </div>
      </AppDialog>
      {dialog}
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import {
  makeStyles, tokens, Button, Input, Field, Select, Textarea,
  DataGrid, DataGridHeader, DataGridHeaderCell, DataGridBody, DataGridRow, DataGridCell,
  TableCellLayout, createTableColumn, Spinner, MessageBar, MessageBarBody, Badge,
  Tooltip,
} from '@fluentui/react-components';
import { Add24Regular, Edit24Regular, Delete24Regular, StarEmphasis24Regular, Checkmark24Regular, ArrowReply24Regular } from '@fluentui/react-icons';
import { getAvaliacoesQualidade, getAvaliacoesQualidadeGestao, createAvaliacaoQualidade, updateAvaliacaoQualidade, deleteAvaliacaoQualidade, decidirAvaliacaoQualidade, getEscolas } from '../services/api';
import type { AvaliacaoQualidade, Escola } from '../types';
import { AppDialog } from '../components/AppDialog';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/EmptyState';
import { useConfirm } from '../hooks/useConfirm';
import { cmpNumero, cmpTexto } from '../utils/tableSort';
import { Stars } from '../components/Stars';
import { useFormStyles } from '../components/FormUtils';
import { useAuth } from '../context/AuthContext';
import { mensagemDeErro } from '../utils/erroApi';

const useStyles = makeStyles({
  page: { padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' },
  tableWrap: { border: `1px solid ${tokens.colorNeutralStroke1}`, borderRadius: tokens.borderRadiusMedium, overflow: 'hidden' },
  actionCell: { display: 'flex', gap: '6px' },
  notaCell: { display: 'inline-flex', alignItems: 'center', gap: '8px', whiteSpace: 'nowrap' },
});

const empty = {
  nota: '', comentario: '', dataAvaliacao: '', escolaId: '',
  inclusaoAcessibilidade: '', segurancaBemEstar: '', infraestruturaRecursos: '',
  ensinoAprendizagem: '', participacaoGestao: '',
};
const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(5 - n);
const rotuloStatus = (status?: AvaliacaoQualidade['status']) =>
  ({ PENDENTE: 'Pendente', APROVADA: 'Aprovada', DEVOLVIDA: 'Devolvida para correção' }[status ?? 'APROVADA']);

export default function AvaliacaoQualidadePage() {
  const s = useStyles();
  const fs = useFormStyles();
  const { isAdmin } = useAuth();
  const { confirmar, dialog } = useConfirm();
  const [avaliacoes, setAvaliacoes] = useState<AvaliacaoQualidade[]>([]);
  const [escolas,    setEscolas]    = useState<Escola[]>([]);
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
    Promise.all([isAdmin ? getAvaliacoesQualidadeGestao() : getAvaliacoesQualidade(), getEscolas()])
      .then(([av, es]) => { setAvaliacoes(av.data); setEscolas(es.data); })
      .catch((e) => setError(mensagemDeErro(e, 'carregar as avaliações e as escolas')))
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, [isAdmin]);

  const openNew  = () => { setForm(empty); setEditId(null); setError(''); setModal(true); };
  const openEdit = (a: AvaliacaoQualidade) => {
    setForm({ 
      nota: String(a.nota), 
      comentario: a.comentario ?? '', 
      dataAvaliacao: a.dataAvaliacao ?? '', 
      escolaId: String(a.escola?.id ?? ''),
      inclusaoAcessibilidade: a.inclusaoAcessibilidade == null ? '' : String(a.inclusaoAcessibilidade),
      segurancaBemEstar: a.segurancaBemEstar == null ? '' : String(a.segurancaBemEstar),
      infraestruturaRecursos: a.infraestruturaRecursos == null ? '' : String(a.infraestruturaRecursos),
      ensinoAprendizagem: a.ensinoAprendizagem == null ? '' : String(a.ensinoAprendizagem),
      participacaoGestao: a.participacaoGestao == null ? '' : String(a.participacaoGestao),
    });
    setEditId(a.id); setError(''); setModal(true);
  };
  const closeModal = () => { setModal(false); setError(''); setSaving(false); };

const handleSubmit = async (ev: React.FormEvent) => {
  ev.preventDefault(); setError(''); setSaving(true);
  
  // Enviando estritamente os campos mapeados pelo DTO no backend
  const payload = { 
    nota: Number(form.nota), 
    comentario: form.comentario || null, 
    dataAvaliacao: form.dataAvaliacao || null,
    inclusaoAcessibilidade: form.inclusaoAcessibilidade ? Number(form.inclusaoAcessibilidade) : null,
    segurancaBemEstar: form.segurancaBemEstar ? Number(form.segurancaBemEstar) : null,
    infraestruturaRecursos: form.infraestruturaRecursos ? Number(form.infraestruturaRecursos) : null,
    ensinoAprendizagem: form.ensinoAprendizagem ? Number(form.ensinoAprendizagem) : null,
    participacaoGestao: form.participacaoGestao ? Number(form.participacaoGestao) : null,
  };

  try {
    if (editId) {
      await updateAvaliacaoQualidade(editId, payload);
    } else {
      await createAvaliacaoQualidade(Number(form.escolaId), payload);
    }
    closeModal(); 
    load();
  } catch (e) { 
    setError(mensagemDeErro(e, 'salvar a avaliação')); 
  } finally { 
    setSaving(false); 
  }
};

  const abrirDecisao = (id: number, status: 'APROVADA' | 'DEVOLVIDA') => {
    setDecisao({ id, status });
    setJustificativa('');
    setError('');
  };
  const enviarDecisao = async () => {
    if (!decisao || !justificativa.trim()) return;
    setDecidindo(true);
    try {
      await decidirAvaliacaoQualidade(decisao.id, decisao.status, justificativa.trim());
      setDecisao(null);
      load();
    } catch (e) {
      setError(mensagemDeErro(e, 'registrar a decisão da avaliação'));
    } finally {
      setDecidindo(false);
    }
  };


  const handleDelete = async (id: number) => {
    if (!(await confirmar('Deseja realmente excluir esta avaliação?'))) return;
    setError('');
    try {
      await deleteAvaliacaoQualidade(id);
      load();
    } catch (e) {
      setError(mensagemDeErro(e, 'excluir a avaliação'));
    }
  };

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }));

  const columns = [
    createTableColumn<AvaliacaoQualidade>({ columnId: 'escola', compare: (a, b) => cmpTexto(a.escola?.nome, b.escola?.nome),   renderHeaderCell: () => 'Escola',    renderCell: i => <TableCellLayout>{i.escola?.nome ?? '—'}</TableCellLayout> }),
    createTableColumn<AvaliacaoQualidade>({ columnId: 'nota', compare: (a, b) => cmpNumero(a.nota, b.nota),     renderHeaderCell: () => 'Nota',      renderCell: i => <TableCellLayout><span className={s.notaCell}><Stars value={i.nota} /><span>{i.nota}/5</span></span></TableCellLayout> }),
    createTableColumn<AvaliacaoQualidade>({ columnId: 'data', compare: (a, b) => cmpTexto(a.dataAvaliacao, b.dataAvaliacao),     renderHeaderCell: () => 'Data',      renderCell: i => <TableCellLayout>{i.dataAvaliacao ?? '—'}</TableCellLayout> }),
    createTableColumn<AvaliacaoQualidade>({ columnId: 'coment',   renderHeaderCell: () => 'Comentário',renderCell: i => <TableCellLayout>{i.comentario ?? '—'}</TableCellLayout> }),
    createTableColumn<AvaliacaoQualidade>({ columnId: 'status', renderHeaderCell: () => 'Situação',
      renderCell: i => <TableCellLayout><Badge color={i.status === 'APROVADA' ? 'success' : i.status === 'DEVOLVIDA' ? 'danger' : 'warning'}>{rotuloStatus(i.status)}</Badge></TableCellLayout> }),
    createTableColumn<AvaliacaoQualidade>({ columnId: 'decisao', renderHeaderCell: () => 'Justificativa / responsável',
      renderCell: i => <TableCellLayout>{i.justificativaDecisao ? `${i.justificativaDecisao} · Professor #${i.decididoPorProfessorId ?? '—'}` : '—'}</TableCellLayout> }),
    ...(isAdmin ? [createTableColumn<AvaliacaoQualidade>({ columnId: 'acoes', renderHeaderCell: () => 'Ações',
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
        icon={<StarEmphasis24Regular />}
        title="Avaliações das Escolas"
        subtitle="Notas de 1 a 5 estrelas para cada escola."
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
              escola: { defaultWidth: 240, minWidth: 160 },
              nota:   { defaultWidth: 170, minWidth: 150 }, // 5 estrelas + "5/5"
              data:   { defaultWidth: 130, minWidth: 110 },
              coment: { minWidth: 240 },
              status: { defaultWidth: 170, minWidth: 160 },
              decisao: { minWidth: 240 },
              acoes:  { defaultWidth: 100, minWidth: 90 },
            }}
          >
            <DataGridHeader><DataGridRow>{({ renderHeaderCell }) => <DataGridHeaderCell>{renderHeaderCell()}</DataGridHeaderCell>}</DataGridRow></DataGridHeader>
            <DataGridBody<AvaliacaoQualidade>>{({ item, rowId }) => <DataGridRow<AvaliacaoQualidade> key={rowId}>{({ renderCell }) => <DataGridCell>{renderCell(item)}</DataGridCell>}</DataGridRow>}</DataGridBody>
          </DataGrid>
          {avaliacoes.length === 0 && <EmptyState message="Nenhuma avaliação cadastrada." />}
        </div>
      )}
      <AppDialog open={modal} title={editId ? 'Editar Avaliação' : 'Nova Avaliação da Escola'} onClose={closeModal}>
        {error && <MessageBar intent="error"><MessageBarBody>{error}</MessageBarBody></MessageBar>}
        <form onSubmit={handleSubmit}>
          <div className={fs.formGrid}>
            <Field label="Escola *" required style={{ gridColumn: '1 / -1' }}>
              <Select required value={form.escolaId} disabled={!!editId} onChange={set('escolaId') as React.ChangeEventHandler<HTMLSelectElement>}>
                <option value="">Selecione...</option>
                {escolas.map(e => <option key={e.id} value={e.id}>{e.nome}</option>)}
              </Select>
            </Field>
            <Field label="Nota (1–5) *" required>
              <Select required value={form.nota} onChange={set('nota') as React.ChangeEventHandler<HTMLSelectElement>}>
                <option value="">Selecione...</option>
                {[1,2,3,4,5].map(n => <option key={n} value={n}>{stars(n)} ({n})</option>)}
              </Select>
            </Field>
            <Field label="Data da Avaliação">
              <Input type="date" value={form.dataAvaliacao} onChange={set('dataAvaliacao')} />
            </Field>
            <Field label="Inclusão e acessibilidade (1–5)">
              <Select value={form.inclusaoAcessibilidade} onChange={set('inclusaoAcessibilidade') as React.ChangeEventHandler<HTMLSelectElement>}>
                <option value="">Não informado</option>{[1,2,3,4,5].map(n => <option key={n} value={n}>{n}</option>)}
              </Select>
            </Field>
            <Field label="Segurança e bem-estar (1–5)">
              <Select value={form.segurancaBemEstar} onChange={set('segurancaBemEstar') as React.ChangeEventHandler<HTMLSelectElement>}>
                <option value="">Não informado</option>{[1,2,3,4,5].map(n => <option key={n} value={n}>{n}</option>)}
              </Select>
            </Field>
            <Field label="Infraestrutura e recursos (1–5)">
              <Select value={form.infraestruturaRecursos} onChange={set('infraestruturaRecursos') as React.ChangeEventHandler<HTMLSelectElement>}>
                <option value="">Não informado</option>{[1,2,3,4,5].map(n => <option key={n} value={n}>{n}</option>)}
              </Select>
            </Field>
            <Field label="Ensino e aprendizagem (1–5)">
              <Select value={form.ensinoAprendizagem} onChange={set('ensinoAprendizagem') as React.ChangeEventHandler<HTMLSelectElement>}>
                <option value="">Não informado</option>{[1,2,3,4,5].map(n => <option key={n} value={n}>{n}</option>)}
              </Select>
            </Field>
            <Field label="Participação e gestão (1–5)">
              <Select value={form.participacaoGestao} onChange={set('participacaoGestao') as React.ChangeEventHandler<HTMLSelectElement>}>
                <option value="">Não informado</option>{[1,2,3,4,5].map(n => <option key={n} value={n}>{n}</option>)}
              </Select>
            </Field>
            <Field label="Comentário" style={{ gridColumn: '1 / -1' }}>
              <Textarea rows={3} value={form.comentario} onChange={set('comentario') as React.ChangeEventHandler<HTMLTextAreaElement>} />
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

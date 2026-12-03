import { useCallback, useEffect, useState } from 'react';
import {
  makeStyles, tokens, Button, Badge, Spinner, MessageBar, MessageBarBody, Text, Input, Textarea, Field,
  Dialog, DialogSurface, DialogBody, DialogTitle, DialogContent, DialogActions,
} from '@fluentui/react-components';
import {
  ArrowSync24Regular, Add24Regular, Edit24Regular, Delete24Regular, Database24Regular,
} from '@fluentui/react-icons';
import {
  listarImportados, importarEndpoint, atualizarImportado, registrarImportado, excluirImportado, erroSchema,
} from '../services/schemasApi';
import type { SchemaImportado, StatusSchema } from '../services/schemasApi';
import { EmptyState } from '../components/EmptyState';

const useStyles = makeStyles({
  caixa: {
    display: 'flex', flexDirection: 'column', gap: '12px', padding: '14px 16px',
    backgroundColor: tokens.colorNeutralBackground2, borderRadius: tokens.borderRadiusMedium,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
  },
  linha: { display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'flex-end' },
  tabelaWrap: {
    border: `1px solid ${tokens.colorNeutralStroke1}`, borderRadius: tokens.borderRadiusMedium, overflow: 'auto',
  },
  tabela: { width: '100%', borderCollapse: 'collapse', fontSize: '15px' },
  th: {
    textAlign: 'left', padding: '10px 12px', backgroundColor: tokens.colorNeutralBackground3,
    borderBottom: `1px solid ${tokens.colorNeutralStroke1}`,
  },
  td: { padding: '10px 12px', borderBottom: `1px solid ${tokens.colorNeutralStroke2}`, verticalAlign: 'top' },
  mono: { fontFamily: 'Consolas, monospace', fontSize: '14px', wordBreak: 'break-all' },
});

const STATUS: Record<StatusSchema, { texto: string; cor: 'warning' | 'success' | 'danger' }> = {
  IMPORTADO: { texto: 'Gerado, falta registrar', cor: 'warning' },
  REGISTRADO: { texto: 'Registrado', cor: 'success' },
  ALTERADO: { texto: 'Alterado, registre de novo', cor: 'warning' },
  ERRO: { texto: 'Erro ao registrar', cor: 'danger' },
};

interface EdState { id: number; nome: string; subject: string; topico: string; schemaAvro: string; avisos: string | null }

const FORM_VAZIO = { nome: '', endpoint: '', subject: '', topico: '', nomeRecord: '' };

interface Props {
  isAdmin: boolean;
  /** Chamado depois de registrar/excluir, para a página recarregar os subjects. */
  aoMudarRegistry: () => void;
}

export default function SchemaImportacao({ isAdmin, aoMudarRegistry }: Props) {
  const styles = useStyles();
  const [lista, setLista] = useState<SchemaImportado[]>([]);
  const [loading, setLoading] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [msg, setMsg] = useState('');
  const [form, setForm] = useState(FORM_VAZIO);
  const [ed, setEd] = useState<EdState | null>(null);

  const carregar = useCallback(async () => {
    try {
      const r = await listarImportados();
      setLista(r.data);
    } catch (e) {
      setErro(erroSchema(e, 'Não consegui listar os schemas importados'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const inicio = window.setTimeout(() => { void carregar(); }, 0);
    return () => window.clearTimeout(inicio);
  }, [carregar]);

  const executar = async (nome: string, fn: () => Promise<string | void>, mexeNoRegistry = false) => {
    setOcupado(true);
    setErro('');
    setMsg('');
    try {
      const retorno = await fn();
      if (retorno) setMsg(retorno);
      if (mexeNoRegistry) aoMudarRegistry();
    } catch (e) {
      setErro(erroSchema(e, `Falha ao ${nome}`));
      if (mexeNoRegistry) aoMudarRegistry();
    } finally {
      await carregar();
      setOcupado(false);
    }
  };

  const abrirEditor = (s: SchemaImportado) =>
    setEd({ id: s.id, nome: s.nome, subject: s.subject, topico: s.topico, schemaAvro: s.schemaAvro, avisos: s.avisos });

  const importar = () => {
    const nome = form.nome.trim().toLowerCase();
    if (lista.some(s => s.nome === nome)
      && !window.confirm(`Já existe uma importação "${nome}". Gerar de novo substitui o schema salvo (edições manuais se perdem). Continuar?`)) {
      return;
    }
    void executar('importar o endpoint', async () => {
      const r = await importarEndpoint({
        nome,
        endpoint: form.endpoint.trim(),
        subject: form.subject.trim() || undefined,
        topico: form.topico.trim() || undefined,
        nomeRecord: form.nomeRecord.trim() || undefined,
      });
      abrirEditor(r.data);
      return `Schema de "${nome}" gerado. Revise os campos, ajuste o que precisar e registre.`;
    });
  };

  const salvar = async (registrar: boolean) => {
    if (!ed) return;
    const atual = ed;
    setEd(null);
    await executar(registrar ? 'salvar e registrar' : 'salvar o schema', async () => {
      await atualizarImportado(atual.id, { subject: atual.subject, topico: atual.topico, schemaAvro: atual.schemaAvro });
      if (!registrar) return 'Schema salvo (ainda não enviado ao Schema Registry).';
      const r = await registrarImportado(atual.id);
      return r.data.mensagem ?? 'Registrado no Schema Registry.';
    }, registrar);
  };

  const excluir = (s: SchemaImportado) => {
    if (!window.confirm(`Excluir a importação "${s.nome}"?`)) return;
    const remover = s.idRegistry != null
      && window.confirm(`Remover também o subject "${s.subject}" do Schema Registry (exclusão definitiva)?`);
    void executar('excluir', async () => {
      await excluirImportado(s.id, remover);
      return remover ? `"${s.nome}" excluído, inclusive do Schema Registry.` : `"${s.nome}" excluído (o Schema Registry foi mantido).`;
    }, remover);
  };

  const podeImportar = isAdmin && !ocupado && form.nome.trim().length >= 2 && form.endpoint.trim().startsWith('http');

  return (
    <>
      {erro && <MessageBar intent="error"><MessageBarBody>{erro}</MessageBarBody></MessageBar>}
      {msg && <MessageBar intent="success"><MessageBarBody>{msg}</MessageBarBody></MessageBar>}

      <section className={styles.caixa} aria-label="Importar de um endpoint">
        <Text weight="semibold" size={500}>Importar schema de um endpoint</Text>
        <Text>
          Informe o módulo e o endpoint que devolve JSON (ex.: http://localhost:8090/api/professores). O backend lê os dados,
          descobre os campos e tipos e gera um schema Avro para você revisar. Nada vai ao Schema Registry até você registrar.
        </Text>
        <div className={styles.linha}>
          <Field label="Módulo (ex.: professores)">
            <Input value={form.nome} onChange={(_, d) => setForm(f => ({ ...f, nome: d.value }))} />
          </Field>
          <Field label="Endpoint (GET que devolve JSON)" style={{ minWidth: 380, flexGrow: 1 }}>
            <Input
              value={form.endpoint} placeholder="http://localhost:8090/api/professores"
              onChange={(_, d) => setForm(f => ({ ...f, endpoint: d.value }))}
            />
          </Field>
          <Button icon={<Add24Regular />} appearance="primary" disabled={!podeImportar} onClick={importar}>
            {ocupado ? <Spinner size="tiny" /> : 'Ler endpoint e gerar schema'}
          </Button>
        </div>
        <details>
          <summary>Opções avançadas (subject, tópico e nome do record)</summary>
          <div className={styles.linha} style={{ marginTop: 8 }}>
            <Field label="Subject (padrão: módulo-value)">
              <Input value={form.subject} onChange={(_, d) => setForm(f => ({ ...f, subject: d.value }))} />
            </Field>
            <Field label="Tópico (padrão: módulo)">
              <Input value={form.topico} onChange={(_, d) => setForm(f => ({ ...f, topico: d.value }))} />
            </Field>
            <Field label="Nome do record (padrão: singular do módulo)">
              <Input value={form.nomeRecord} onChange={(_, d) => setForm(f => ({ ...f, nomeRecord: d.value }))} />
            </Field>
          </div>
        </details>
      </section>

      <div className={styles.linha} style={{ alignItems: 'center' }}>
        <Text weight="semibold" size={500}>Schemas importados</Text>
        <Button icon={<ArrowSync24Regular />} appearance="outline" disabled={loading || ocupado} onClick={() => { void carregar(); }}>
          Atualizar
        </Button>
      </div>

      {loading ? <Spinner label="Lendo os schemas importados..." /> : (
        <div className={styles.tabelaWrap}>
          <table className={styles.tabela} aria-label="Schemas importados">
            <thead>
              <tr>
                <th className={styles.th}>Módulo</th>
                <th className={styles.th}>Endpoint</th>
                <th className={styles.th}>Subject / tópico</th>
                <th className={styles.th}>Situação</th>
                <th className={styles.th}>Registro</th>
                <th className={styles.th}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {lista.map(s => (
                <tr key={s.id}>
                  <td className={styles.td}><b>{s.nome}</b></td>
                  <td className={`${styles.td} ${styles.mono}`}>{s.endpoint}</td>
                  <td className={styles.td}>
                    <span className={styles.mono}>{s.subject}</span><br />
                    <span className={styles.mono}>{s.topico}</span>
                  </td>
                  <td className={styles.td}>
                    <Badge appearance="filled" color={STATUS[s.status].cor}>{STATUS[s.status].texto}</Badge>
                    {s.mensagem && <div style={{ marginTop: 6 }}><Text size={300}>{s.mensagem}</Text></div>}
                  </td>
                  <td className={styles.td}>
                    {s.idRegistry != null ? `id ${s.idRegistry}, v${s.versaoRegistry}` : '—'}
                  </td>
                  <td className={styles.td}>
                    <div className={styles.linha}>
                      <Button size="small" icon={<Edit24Regular />} appearance="outline" onClick={() => abrirEditor(s)}>
                        Ver / alterar
                      </Button>
                      <Button
                        size="small" icon={<Database24Regular />} appearance="primary"
                        disabled={!isAdmin || ocupado || s.status === 'REGISTRADO'}
                        onClick={() => { void executar('registrar', async () => {
                          const r = await registrarImportado(s.id);
                          return r.data.mensagem ?? 'Registrado.';
                        }, true); }}
                      >
                        Registrar
                      </Button>
                      <Button
                        size="small" icon={<Delete24Regular />} appearance="outline"
                        disabled={!isAdmin || ocupado} onClick={() => excluir(s)}
                      >
                        Excluir
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {lista.length === 0 && <EmptyState message="Nenhum schema importado ainda. Informe um endpoint acima." />}
        </div>
      )}

      <Dialog open={Boolean(ed)} onOpenChange={(_, d) => { if (!d.open) setEd(null); }}>
        <DialogSurface style={{ maxWidth: 820, width: '95vw' }}>
          <DialogBody>
            <DialogTitle>Schema do módulo {ed?.nome}</DialogTitle>
            <DialogContent style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {ed?.avisos && (
                <MessageBar intent="warning">
                  <MessageBarBody>
                    <b>Suposições feitas ao gerar:</b>
                    <div style={{ whiteSpace: 'pre-wrap' }}>{ed.avisos}</div>
                  </MessageBarBody>
                </MessageBar>
              )}
              <MessageBar intent="info">
                <MessageBarBody>
                  O schema nasce da resposta da API. Antes de registrar, tire o que não deve virar contrato
                  (ex.: id do banco, metadados do Kafka, objetos aninhados que deveriam ser só um uuid).
                </MessageBarBody>
              </MessageBar>
              <div className={styles.linha}>
                <Field label="Subject">
                  <Input value={ed?.subject ?? ''} onChange={(_, d) => setEd(e => (e ? { ...e, subject: d.value } : e))} />
                </Field>
                <Field label="Tópico">
                  <Input value={ed?.topico ?? ''} onChange={(_, d) => setEd(e => (e ? { ...e, topico: d.value } : e))} />
                </Field>
              </div>
              <Field label="Schema Avro">
                <Textarea
                  value={ed?.schemaAvro ?? ''} rows={16} resize="vertical"
                  textarea={{ style: { fontFamily: 'Consolas, monospace', fontSize: 14 } }}
                  onChange={(_, d) => setEd(e => (e ? { ...e, schemaAvro: d.value } : e))}
                />
              </Field>
            </DialogContent>
            <DialogActions>
              <Button appearance="secondary" onClick={() => setEd(null)}>Fechar</Button>
              <Button appearance="outline" disabled={!isAdmin || ocupado} onClick={() => { void salvar(false); }}>Salvar</Button>
              <Button appearance="primary" disabled={!isAdmin || ocupado} onClick={() => { void salvar(true); }}>
                Salvar e registrar
              </Button>
            </DialogActions>
          </DialogBody>
        </DialogSurface>
      </Dialog>
    </>
  );
}

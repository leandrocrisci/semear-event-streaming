import { useEffect, useState } from 'react';
import {
  makeStyles, tokens, Button, Badge, Spinner, MessageBar, MessageBarBody, Text, Select, Textarea, Field,
} from '@fluentui/react-components';
import { CheckmarkCircle24Regular, Warning24Regular } from '@fluentui/react-icons';
import {
  listarImportados, getContrato, validarContrato, simularEvolucao, erroSchema,
} from '../services/schemasApi';
import type {
  SchemaImportado, Contrato, ValidacaoContrato, SimulacaoEvolucao, Veredito,
} from '../services/schemasApi';
import { EmptyState } from '../components/EmptyState';

const useStyles = makeStyles({
  caixa: {
    display: 'flex', flexDirection: 'column', gap: '12px', padding: '14px 16px',
    backgroundColor: tokens.colorNeutralBackground2, borderRadius: tokens.borderRadiusMedium,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
  },
  linha: { display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' },
  tabelaWrap: {
    border: `1px solid ${tokens.colorNeutralStroke1}`, borderRadius: tokens.borderRadiusMedium, overflow: 'auto',
  },
  tabela: { width: '100%', borderCollapse: 'collapse', fontSize: '15px' },
  th: {
    textAlign: 'left', padding: '10px 12px', backgroundColor: tokens.colorNeutralBackground3,
    borderBottom: `1px solid ${tokens.colorNeutralStroke1}`,
  },
  td: { padding: '10px 12px', borderBottom: `1px solid ${tokens.colorNeutralStroke2}` },
  codigo: {
    margin: 0, padding: '12px', fontFamily: 'Consolas, monospace', fontSize: '14px', whiteSpace: 'pre-wrap',
    backgroundColor: tokens.colorNeutralBackground1, border: `1px solid ${tokens.colorNeutralStroke1}`,
    borderRadius: tokens.borderRadiusMedium,
  },
  grade3: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' },
  cartao: {
    display: 'flex', flexDirection: 'column', gap: '8px', padding: '12px 14px',
    border: `1px solid ${tokens.colorNeutralStroke1}`, borderRadius: tokens.borderRadiusMedium,
    backgroundColor: tokens.colorNeutralBackground1,
  },
});

const bonito = (texto: string) => {
  try { return JSON.stringify(JSON.parse(texto), null, 2); } catch { return texto; }
};

const primeiroItem = (amostra: string | null) => {
  if (!amostra) return '';
  try {
    const dados: unknown = JSON.parse(amostra);
    return JSON.stringify(Array.isArray(dados) ? dados[0] : dados, null, 2) ?? '';
  } catch { return amostra; }
};

/* ------------------------- exercícios de evolução ------------------------- */
interface CampoAvro { name: string; type: unknown; default?: unknown }
interface RecordAvro { fields: CampoAvro[] }

interface Exercicio {
  titulo: string;
  esperado: string;
  aplicar: (s: RecordAvro) => boolean;
}

const EXERCICIOS: Exercicio[] = [
  {
    titulo: '1. Campo novo opcional (com default)',
    esperado: 'Compatível em BACKWARD, FORWARD e FULL. Quem lê com o schema novo usa o default nos dados antigos; quem lê com o antigo ignora o campo extra.',
    aplicar: s => { s.fields.push({ name: 'apelido', type: ['null', 'string'], default: null }); return true; },
  },
  {
    titulo: '2. Campo novo obrigatório (sem default)',
    esperado: 'Quebra BACKWARD: o schema novo não sabe o que colocar nos dados antigos. FORWARD continua ok. Resultado FULL: incompatível.',
    aplicar: s => { s.fields.push({ name: 'codigo', type: 'string' }); return true; },
  },
  {
    titulo: '3. Remover um campo obrigatório',
    esperado: 'Quebra FORWARD: o schema antigo ainda exige o campo, mas os dados novos não trazem. BACKWARD continua ok.',
    aplicar: s => {
      const i = s.fields.findIndex(f => !('default' in f));
      if (i < 0) return false;
      s.fields.splice(i, 1);
      return true;
    },
  },
  {
    titulo: '4. Tornar um campo string opcional',
    esperado: 'BACKWARD ok (o novo lê string e null). FORWARD quebra: o schema antigo não sabe ler o null que os dados novos podem trazer.',
    aplicar: s => {
      const f = s.fields.find(c => c.type === 'string');
      if (!f) return false;
      f.type = ['null', 'string'];
      f.default = null;
      return true;
    },
  },
  {
    titulo: '5. Trocar o tipo de um campo (long para string)',
    esperado: 'Quebra BACKWARD e FORWARD: não existe promoção de long para string.',
    aplicar: s => {
      const f = s.fields.find(c => c.type === 'long');
      if (!f) return false;
      f.type = 'string';
      return true;
    },
  },
];

const Resultado = ({ nome, v }: { nome: string; v: Veredito }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
      <Text weight="semibold">{nome}</Text>
      <Badge appearance="filled" color={v.compativel ? 'success' : 'danger'}>
        {v.compativel ? 'Compatível' : 'Incompatível'}
      </Badge>
    </div>
    {v.motivos.map(m => <Text key={m} size={300}>{m}</Text>)}
  </div>
);

export default function SchemaContratoPage() {
  const styles = useStyles();
  const [lista, setLista] = useState<SchemaImportado[]>([]);
  const [loading, setLoading] = useState(true);
  const [selId, setSelId] = useState(0);
  const [contratoCarregado, setContratoCarregado] = useState<{ id: number; contrato: Contrato } | null>(null);
  const [payload, setPayload] = useState('');
  const [novoSchema, setNovoSchema] = useState('');
  const [validacao, setValidacao] = useState<ValidacaoContrato | null>(null);
  const [simulacao, setSimulacao] = useState<SimulacaoEvolucao | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');

  const atual = lista.find(s => s.id === selId);
  const atualId = atual?.id;
  const contrato = contratoCarregado?.id === atualId ? contratoCarregado?.contrato ?? null : null;

  const selecionar = (id: number) => {
    const alvo = lista.find(s => s.id === id);
    setSelId(id);
    setValidacao(null);
    setSimulacao(null);
    setErro('');
    setPayload(alvo ? primeiroItem(alvo.jsonAmostra) : '');
    setNovoSchema(alvo ? bonito(alvo.schemaAvro) : '');
  };

  useEffect(() => {
    let ativo = true;
    listarImportados()
      .then(r => {
        if (!ativo) return;
        setLista(r.data);
        const primeiro = r.data[0];
        if (primeiro) {
          setSelId(primeiro.id);
          setPayload(primeiroItem(primeiro.jsonAmostra));
          setNovoSchema(bonito(primeiro.schemaAvro));
        }
      })
      .catch(e => { if (ativo) setErro(erroSchema(e, 'Não consegui listar os schemas importados')); })
      .finally(() => { if (ativo) setLoading(false); });
    return () => { ativo = false; };
  }, []);

  useEffect(() => {
    if (atualId === undefined) return undefined;
    let ativo = true;
    getContrato(atualId)
      .then(r => { if (ativo) setContratoCarregado({ id: atualId, contrato: r.data }); })
      .catch(e => { if (ativo) setErro(erroSchema(e, 'Não consegui ler o contrato')); });
    return () => { ativo = false; };
  }, [atualId]);

  const validar = async () => {
    if (!atual) return;
    setOcupado(true);
    setErro('');
    try {
      setValidacao((await validarContrato(atual.id, payload)).data);
    } catch (e) {
      setErro(erroSchema(e, 'Falha ao validar'));
    } finally {
      setOcupado(false);
    }
  };

  const simular = async () => {
    if (!atual) return;
    setOcupado(true);
    setErro('');
    try {
      setSimulacao((await simularEvolucao(atual.id, novoSchema)).data);
    } catch (e) {
      setErro(erroSchema(e, 'Falha ao simular'));
    } finally {
      setOcupado(false);
    }
  };

  const carregarExercicio = (ex: Exercicio) => {
    if (!atual) return;
    try {
      const copia = JSON.parse(atual.schemaAvro) as RecordAvro;
      if (!ex.aplicar(copia)) {
        setErro('Este schema não tem um campo que sirva para este exercício. Tente outro.');
        return;
      }
      setErro('');
      setSimulacao(null);
      setNovoSchema(JSON.stringify(copia, null, 2));
    } catch {
      setErro('Não consegui montar o exercício a partir do schema salvo.');
    }
  };

  if (loading) return <Spinner label="Lendo os schemas importados..." />;

  if (lista.length === 0) {
    return <EmptyState message="Importe um endpoint na aba Importar endpoint para estudar o contrato dele." />;
  }

  return (
    <>
      {erro && <MessageBar intent="error"><MessageBarBody>{erro}</MessageBarBody></MessageBar>}

      <section className={styles.caixa} aria-label="O que é um contrato">
        <Text weight="semibold" size={500}>Contratos de dados em 1 minuto</Text>
        <Text>
          O schema é o contrato entre quem produz e quem consome a mensagem. O subject guarda as versões; cada versão tem um
          id global. A compatibilidade define que mudanças são permitidas entre versões: BACKWARD (o schema novo lê dados
          antigos, por isso os consumidores atualizam primeiro), FORWARD (o schema antigo lê dados novos, por isso os
          produtores atualizam primeiro) e FULL (os dois). Regra de bolso: campo novo precisa de default; remover só campo
          que tinha default.
        </Text>
        <Text>
          Atenção: o contrato da mensagem não é a resposta da API REST. Campos como id do banco, metadados do Kafka e objetos
          aninhados costumam ficar fora do contrato.
        </Text>
      </section>

      <Field label="Schema para estudar" style={{ maxWidth: 420 }}>
        <Select value={String(selId)} onChange={e => selecionar(Number(e.target.value))}>
          {lista.map(s => <option key={s.id} value={s.id}>{s.nome} ({s.subject})</option>)}
        </Select>
      </Field>

      {/* 1) Contrato */}
      <section className={styles.caixa} aria-label="Campos do contrato">
        <Text weight="semibold" size={500}>1. O contrato: {contrato?.nomeRecord ?? '...'}</Text>
        <Text>
          Obrigatório quer dizer sem default: quem escreve precisa informar o campo. Um campo com null na união aceita valor nulo,
          mas continua obrigatório se não tiver default.
        </Text>
        <div className={styles.tabelaWrap}>
          <table className={styles.tabela} aria-label="Campos">
            <thead>
              <tr>
                <th className={styles.th}>Campo</th>
                <th className={styles.th}>Tipo</th>
                <th className={styles.th}>Aceita null</th>
                <th className={styles.th}>Default</th>
              </tr>
            </thead>
            <tbody>
              {contrato?.campos.map(c => (
                <tr key={c.nome}>
                  <td className={styles.td}><b>{c.nome}</b></td>
                  <td className={styles.td}>{c.tipo}</td>
                  <td className={styles.td}>{c.aceitaNulo ? 'Sim' : 'Não'}</td>
                  <td className={styles.td}>{c.temDefault ? c.padrao : 'sem default (obrigatório)'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 2) Validar */}
      <section className={styles.caixa} aria-label="Validar um JSON">
        <Text weight="semibold" size={500}>2. Validar um JSON contra o contrato</Text>
        <Text>
          Começa com o primeiro item lido do endpoint. Apague um campo obrigatório, troque um número por texto ou
          acrescente um campo novo e veja o que o contrato diz.
        </Text>
        <Textarea
          aria-label="JSON para validar" value={payload} rows={10} resize="vertical"
          textarea={{ style: { fontFamily: 'Consolas, monospace', fontSize: 14 } }}
          onChange={(_, d) => { setPayload(d.value); setValidacao(null); }}
        />
        <div className={styles.linha}>
          <Button appearance="primary" disabled={ocupado || !payload.trim()} onClick={() => { void validar(); }}>
            Validar
          </Button>
          {validacao && (
            <Badge
              appearance="filled" color={validacao.valido ? 'success' : 'danger'}
              icon={validacao.valido ? <CheckmarkCircle24Regular /> : <Warning24Regular />}
            >
              {validacao.valido ? 'Cumpre o contrato' : `${validacao.erros.length} violação(ões)`}
            </Badge>
          )}
        </div>
        {validacao?.erros.map(m => <Text key={m}>• {m}</Text>)}
        {validacao?.avisos.map(m => <Text key={m} italic>Aviso: {m}</Text>)}
      </section>

      {/* 3) Simular evolução */}
      <section className={styles.caixa} aria-label="Simular evolução do contrato">
        <Text weight="semibold" size={500}>3. Simular uma nova versão do contrato</Text>
        <Text>
          Edite o schema abaixo (ou carregue um exercício) e clique em Simular. Você vê a análise por campo e, se o schema já
          estiver registrado, o veredito oficial do Schema Registry. Nada é gravado.
        </Text>
        <div className={styles.grade3}>
          {EXERCICIOS.map(ex => (
            <div key={ex.titulo} className={styles.cartao}>
              <Text weight="semibold">{ex.titulo}</Text>
              <Text size={300}>{ex.esperado}</Text>
              <Button size="small" appearance="outline" onClick={() => carregarExercicio(ex)}>Carregar no simulador</Button>
            </div>
          ))}
        </div>
        <Textarea
          aria-label="Nova versão do schema" value={novoSchema} rows={14} resize="vertical"
          textarea={{ style: { fontFamily: 'Consolas, monospace', fontSize: 14 } }}
          onChange={(_, d) => { setNovoSchema(d.value); setSimulacao(null); }}
        />
        <div className={styles.linha}>
          <Button appearance="primary" disabled={ocupado || !novoSchema.trim()} onClick={() => { void simular(); }}>
            Simular
          </Button>
          <Button appearance="outline" disabled={!atual} onClick={() => { if (atual) { setNovoSchema(bonito(atual.schemaAvro)); setSimulacao(null); } }}>
            Voltar ao schema atual
          </Button>
        </div>

        {simulacao && (
          <div className={styles.cartao}>
            {simulacao.mudancas.length === 0
              ? <Text>Nenhuma diferença nos campos do record.</Text>
              : <>
                <Text weight="semibold">O que mudou</Text>
                {simulacao.mudancas.map(m => <Text key={m}>• {m}</Text>)}
              </>}
            <div className={styles.grade3}>
              <Resultado nome="BACKWARD" v={simulacao.backward} />
              <Resultado nome="FORWARD" v={simulacao.forward} />
              <Resultado nome="FULL" v={simulacao.full} />
            </div>
            <Text weight="semibold">Veredito do Schema Registry</Text>
            {simulacao.registry.testado
              ? (
                <div className={styles.linha}>
                  <Badge appearance="filled" color={simulacao.registry.compativel ? 'success' : 'danger'}>
                    {simulacao.registry.compativel ? 'Compatível' : 'Incompatível'}
                  </Badge>
                  <Text>{simulacao.registry.mensagem}</Text>
                </div>
              )
              : <Text italic>{simulacao.registry.mensagem}</Text>}
            <Text size={300}>
              A análise por campo é local e só olha o record de topo, para explicar o motivo. O nível de compatibilidade
              configurado no subject (aba Schemas e versões) é o que o Schema Registry aplica de verdade.
            </Text>
          </div>
        )}
      </section>
    </>
  );
}

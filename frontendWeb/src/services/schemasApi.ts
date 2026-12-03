import api from './api';

const BASE = '/schemas';

export type StatusSchema = 'IMPORTADO' | 'REGISTRADO' | 'ALTERADO' | 'ERRO';

export interface SchemaImportado {
  id: number;
  nome: string;
  endpoint: string;
  subject: string;
  topico: string;
  schemaTipo: string;
  schemaAvro: string;
  jsonAmostra: string | null;
  avisos: string | null;
  status: StatusSchema;
  idRegistry: number | null;
  versaoRegistry: number | null;
  mensagem: string | null;
  criadoEm: string;
  atualizadoEm: string;
  registradoEm: string | null;
}

export interface CampoContrato {
  nome: string;
  tipo: string;
  aceitaNulo: boolean;
  temDefault: boolean;
  padrao: string | null;
}

export interface Contrato {
  nomeRecord: string;
  namespace: string | null;
  campos: CampoContrato[];
}

export interface ValidacaoContrato {
  valido: boolean;
  erros: string[];
  avisos: string[];
}

export interface Veredito {
  compativel: boolean;
  motivos: string[];
}

export interface SimulacaoEvolucao {
  backward: Veredito;
  forward: Veredito;
  full: Veredito;
  mudancas: string[];
  registry: { testado: boolean; compativel: boolean | null; mensagem: string };
}

export interface DadosImportacao {
  nome: string;
  endpoint: string;
  subject?: string;
  topico?: string;
  nomeRecord?: string;
}

export const listarImportados = () => api.get<SchemaImportado[]>(BASE);

export const importarEndpoint = (dados: DadosImportacao) =>
  api.post<SchemaImportado>(`${BASE}/importar`, dados);

export const atualizarImportado = (id: number, dados: { subject: string; topico: string; schemaAvro: string }) =>
  api.put<SchemaImportado>(`${BASE}/${id}`, dados);

export const registrarImportado = (id: number) => api.post<SchemaImportado>(`${BASE}/${id}/registrar`);

export const excluirImportado = (id: number, removerDoRegistry: boolean) =>
  api.delete(`${BASE}/${id}`, { params: { removerDoRegistry } });

export const getContrato = (id: number) => api.get<Contrato>(`${BASE}/${id}/contrato`);

export const validarContrato = (id: number, payload: string) =>
  api.post<ValidacaoContrato>(`${BASE}/${id}/validar`, { payload });

export const simularEvolucao = (id: number, schemaAvro: string) =>
  api.post<SimulacaoEvolucao>(`${BASE}/${id}/simular`, { schemaAvro });

/** Lê {"erro": "..."} devolvido pelo SchemaImportadoController. */
export const erroSchema = (e: unknown, padrao: string): string => {
  const detalhe = (e as { response?: { data?: { erro?: string } } })?.response?.data?.erro;
  if (detalhe) return detalhe;
  return e instanceof Error ? `${padrao}: ${e.message}` : padrao;
};

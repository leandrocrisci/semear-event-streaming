// Tipos centrais compartilhados entre todas as páginas

export interface Escola {
  id: number;
  uuid?: string;
  nome: string;
  tipo: string;
  telefone?: string;
  email?: string;
  syncOrigem?: string | null;
  kafkaOffset?: number | null;
}

export type StatusKafka = 'SOMENTE_KAFKA' | 'SINCRONIZADO' | 'DESATUALIZADO' | 'SOMENTE_POSTGRES';

export interface ModuloLab {
  nome: string;
  titulo: string;
  topico: string;
  tabela: string;
  subject: string;
  atrasoSegundos: number;
  schema: string;
  registry: {
    registrado: boolean;
    atualizado?: boolean;
    pendente?: boolean;
    id?: number;
    versao?: number;
    erro?: string;
  };
}

export type EstadoLab =
  | 'NA_MEMORIA'
  | 'TRANSFERINDO'
  | 'ERRO'
  | 'NO_KAFKA'
  | 'SINCRONIZADO'
  | 'DESATUALIZADO'
  | 'SO_POSTGRES';

export interface RegistroLab {
  uuid: string;
  titulo?: string;
  naMemoria: boolean;
  noKafka: boolean;
  noPostgres: boolean;
  desatualizado: boolean;
  estado: EstadoLab;
  erro?: string;
  criadoEm?: number;
  transferirEm?: number;
  thread?: string;
  kafkaPartition?: number;
  kafkaOffset?: number;
  kafkaTimestamp?: number;
  postgresId?: number;
  syncOrigem?: string | null;
  gravadoPgEm?: number;
}

export interface Curso {
  id: number;
  nome: string;
  descricao?: string;
  cargaHoraria?: number;
  escola?: Escola;
}

export interface Aluno {
  id: number;
  nome: string;
  area?: 'urbana' | 'rural';
  distanciaEscola?: number;
  tipoTransporte?: 'a_pe' | 'transporte_escolar' | 'transporte_publico' | 'proprio';
  tempoDeslocamentoMinutos?: number;
  email?: string;
  telefone?: string;
  dataNascimento?: string;
  escolaId?: number;
  curso?: Curso;
  escola?: Escola;
}

export interface Professor {
  id: number;
  uuid?: string;
  nome: string;
  email?: string;
  telefone?: string;
  especialidade?: string;
  biografia?: string;
  escola?: Escola;
  syncOrigem?: string | null;
  kafkaPartition?: number | null;
  kafkaOffset?: number | null;
  kafkaTimestamp?: string | null;
}

export interface Pedido {
  id: number;
  escola?: Escola;
  produto?: Produto;
  professor?: Professor;
  quantidade: number;
  valorUnitario: number;
  dataPedido?: string;
  statusPedido: 'processando' | 'enviado' | 'entregue' | 'cancelado';
}

export interface Produto {
  id: number;
  nome: string;
  descricao?: string;
  preco: number;
  quantidade: number;
  icone?: string; // <-- Inclua esta linha no seu arquivo de tipos TypeScript
}


export interface AvaliacaoAluno {
  id: number;
  nota: number;
  observacao?: string;
  dataAvaliacao?: string;
  aluno?: Aluno;
  curso?: Curso;
}

export interface AvaliacaoCurso {
  id: number;
  nota: number;
  observacao?: string;
  dataAvaliacao?: string;
  curso?: Curso;
  status?: 'PENDENTE' | 'APROVADA' | 'DEVOLVIDA';
  criadoPorProfessorId?: number;
  decididoPorProfessorId?: number;
  justificativaDecisao?: string;
  dataDecisao?: string;
  relevanciaConteudo?: number;
  didaticaApoioDocente?: number;
  materiaisAcessibilidade?: number;
  avaliacaoFeedback?: number;
  aplicacaoPratica?: number;
}

export interface AvaliacaoQualidade {
  id: number;
  nota: number;
  comentario?: string;
  dataAvaliacao?: string;
  escola?: Escola;
  status?: 'PENDENTE' | 'APROVADA' | 'DEVOLVIDA';
  criadoPorProfessorId?: number;
  decididoPorProfessorId?: number;
  justificativaDecisao?: string;
  dataDecisao?: string;
  inclusaoAcessibilidade?: number;
  segurancaBemEstar?: number;
  infraestruturaRecursos?: number;
  ensinoAprendizagem?: number;
  participacaoGestao?: number;
}

export interface EnderecoEscola {
  id: number;
  logradouro: string;
  numero?: string;
  bairro?: string;
  cidade: string;
  estado: string;
  cep?: string;
  tipoLocalizacao?: 'urbana' | 'rural';
  latitude?: number | string | null;
  longitude?: number | string | null;
  formattedAddress?: string;
  escolaId?: number;
  escola?: Escola;
}

export interface EnderecoAluno {
  id: number;
  logradouro: string;
  numero?: string;
  bairro?: string;
  cidade: string;
  estado: string;
  cep?: string;
  aluno?: Aluno;
}

export interface ProgressoAluno {
  id: number;
  percentualConclusao: number;
  dataAtualizacao?: string;
  aluno?: Aluno;
  curso?: Curso;
}

export interface CrmInteracao {
  id: number;
  escola: Escola;
  curso?: Curso;
  responsavel?: Professor;
  tipo: 'ligacao' | 'email' | 'reuniao' | 'visita' | 'mensagem' | 'outro';
  assunto: string;
  descricao?: string;
  dataInteracao: string;
  proximoContato?: string;
}

export interface CrmTarefa {
  id: number;
  escola: Escola;
  curso?: Curso;
  responsavel?: Professor;
  titulo: string;
  descricao?: string;
  prioridade: 'baixa' | 'media' | 'alta';
  status: 'pendente' | 'em_andamento' | 'concluida' | 'cancelada';
  dataVencimento?: string;
  criadaEm?: string;
  concluidaEm?: string;
}

export interface CrmOferta {
  id: number;
  escola: Escola;
  curso?: Curso;
  titulo: string;
  descricao?: string;
  valorEstimado?: number;
  status: 'rascunho' | 'proposta' | 'em_negociacao' | 'aceita' | 'recusada';
  validade?: string;
  criadaEm?: string;
}

export type UserRole = 'admin' | 'user';

// ─────────────────────────────────────────────────────────────────────────────
// Textos da página "Agradecimentos". Para personalizar, edite este arquivo.
// ─────────────────────────────────────────────────────────────────────────────

/** Nome exibido na assinatura da carta. */
export const AUTOR = '';

// ── O sistema ─────────────────────────────────────────────────────────────────

export const resumoSistema = {
  nome: 'Portal de Suprimentos ODS 4',
  descricao:
    'Sistema de gestão educacional alinhado ao Objetivo de Desenvolvimento Sustentável 4 (Educação de Qualidade) da Agenda 2030. Reúne cadastros, avaliações, indicadores socioespaciais e um catálogo de suprimentos. O laboratório de streaming demonstra Kafka, Avro, Schema Registry e Kafka Connect sem substituir a persistência transacional da aplicação.',
};

export interface Recurso {
  id: 'cadastros' | 'avaliacoes' | 'mapa' | 'suprimentos' | 'auditoria' | 'experiencia';
  titulo: string;
  texto: string;
}

export const recursos: Recurso[] = [
  {
    id: 'cadastros',
    titulo: 'Cadastros',
    texto: 'Escolas, cursos, alunos, professores e endereços, com busca de endereço pelo CEP (ViaCEP) e cadastro de escola em duas etapas.',
  },
  {
    id: 'avaliacoes',
    titulo: 'Avaliações',
    texto: 'Notas de 0 a 10 para os cursos e de 1 a 5 para a qualidade de cada escola, com data e observações.',
  },
  {
    id: 'mapa',
    titulo: 'Mapa e indicadores',
    texto: 'Dashboard com Google Maps: raio de deslocamento dos alunos, zona rural e urbana, transporte escolar, tempo de trajeto e nota de qualidade.',
  },
  {
    id: 'suprimentos',
    titulo: 'Suprimentos',
    texto: 'Catálogo de produtos em vitrine e em estoque, e pedidos ligados a uma escola, a um produto e a um professor.',
  },
  {
    id: 'auditoria',
    titulo: 'Relatórios e auditoria',
    texto: 'Relatório gerencial socioespacial e uma Central de Eventos que registra as chamadas à API em tempo real, com latência e payload.',
  },
  {
    id: 'experiencia',
    titulo: 'Experiência de uso',
    texto: 'Perfis de usuário e administrador, modo claro e escuro, página do ODS 4 com dados oficiais e documentação técnica integrada.',
  },
];

// ── Arquitetura ───────────────────────────────────────────────────────────────

export const fluxo = [
  { titulo: 'Navegador', detalhe: 'React 19, TypeScript e Fluent UI v9' },
  { titulo: 'Cliente HTTP', detalhe: 'Axios em /api, com registro na Central de Eventos' },
  { titulo: 'API REST', detalhe: 'Spring Boot 3.3: Controller, Service e Repository' },
  { titulo: 'Banco de dados', detalhe: 'PostgreSQL com Spring Data JPA e Hibernate' },
];

export const integracoes = ['Google Maps JavaScript API', 'ViaCEP', 'Google Sheets (importação opcional)'];

// ── Tecnologias ───────────────────────────────────────────────────────────────

export const resumoExecutivoN8n =
  'O n8n é uma plataforma de automação de fluxos de trabalho que conecta aplicações e serviços por meio de integrações visuais e APIs. Hospedado em Docker, pode ser executado sob controle da própria infraestrutura e, neste projeto, representa uma possibilidade de integrar e automatizar processos entre o portal, sua API e outros serviços, sem substituir a lógica central do sistema.';

export interface Tecnologia {
  nome: string;
  papel: string;
}

export interface GrupoTecnologias {
  titulo: string;
  itens: Tecnologia[];
}

export const tecnologias: GrupoTecnologias[] = [
  {
    titulo: 'Backend',
    itens: [
      { nome: 'Java 21', papel: 'Linguagem do servidor' },
      { nome: 'Spring Boot 3.3', papel: 'API REST, injeção de dependência e configuração' },
      { nome: 'Spring Data JPA', papel: 'Repositórios com consultas derivadas, sem SQL manual' },
      { nome: 'Hibernate 6.5', papel: 'Mapeamento objeto-relacional das entidades' },
      { nome: 'PostgreSQL', papel: 'Banco de dados relacional' },
      { nome: 'Maven', papel: 'Build e gerenciamento de dependências' },
    ],
  },
  {
    titulo: 'Frontend',
    itens: [
      { nome: 'React 19 e TypeScript', papel: 'Componentes, estado e tipagem' },
      { nome: 'Fluent UI v9', papel: 'Design system da Microsoft (componentes, tokens e ícones)' },
      { nome: 'Griffel (makeStyles)', papel: 'Estilos em CSS-in-JS com tema claro e escuro' },
      { nome: 'Vite 8', papel: 'Servidor de desenvolvimento e build' },
      { nome: 'React Router 7', papel: 'Navegação entre as telas' },
      { nome: 'Axios', papel: 'Consumo da API REST e interceptores de log' },
    ],
  },
  {
    titulo: 'Integrações',
    itens: [
      { nome: 'Google Maps JavaScript API', papel: 'Mapa interativo das escolas, marcadores e raio de deslocamento' },
      { nome: 'ViaCEP', papel: 'Preenchimento de endereço a partir do CEP' },
      { nome: 'Google Sheets', papel: 'Importação opcional de produtos a partir de planilha' },
    ],
  },
  {
    titulo: 'Automação',
    itens: [
      { nome: 'n8n', papel: 'Automação visual de fluxos e integração entre aplicações e APIs; pode ser hospedado em Docker' },
    ],
  },
  {
    titulo: 'Streaming de dados',
    itens: [
      { nome: 'Apache Kafka e Avro', papel: 'Laboratório de publicação e leitura de registros de exemplo' },
      { nome: 'Schema Registry e Kafka Connect', papel: 'Evolução de schemas e demonstração de integração com PostgreSQL' },
    ],
  },
  {
    titulo: 'Ferramentas',
    itens: [
      { nome: 'Git', papel: 'Versionamento e histórico do código' },
      { nome: 'VS Code', papel: 'Editor das aulas de Python e do projeto, com extensões para Java, Spring e React' },
      { nome: 'Eclipse', papel: 'IDE usada nas aulas de Java' },
      { nome: 'MySQL Workbench', papel: 'SQL do treinamento e primeiras versões do banco, antes da migração para PostgreSQL' },
      { nome: 'Postman, Insomnia e curl', papel: 'Testes dos endpoints da API' },
      { nome: 'Draw.io', papel: 'Diagramas de arquitetura, ER e UML da documentação' },
    ],
  },
  {
    titulo: 'Certificação',
    itens: [
      {
        nome: 'Microsoft® Certified Technology Specialist: BizTalk Server 2006, Custom Applications',
        papel: 'Certificação em desenvolvimento de aplicações personalizadas com Microsoft BizTalk Server 2006',
      },
    ],
  },
];

// ── Carta de agradecimento ────────────────────────────────────────────────────

export const AGRADECIMENTO = {
  titulo: 'Obrigado por conhecer o Semear',
  paragrafos: [
    'O Semear reúne recursos para organizar informações educacionais e acompanhar indicadores de escolas, cursos e alunos.',
    'Além da aplicação de gestão, o projeto mantém um laboratório didático de streaming para explorar eventos, schemas e integração com PostgreSQL.',
    'Agradeço a todas as pessoas que contribuíram com ideias, testes e melhorias para este projeto.',
  ],
};

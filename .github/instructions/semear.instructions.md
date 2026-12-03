---
description: Instruções para modernizar, proteger e melhorar a arquitetura do projeto Semear (Spring Boot + React + PostgreSQL + Kafka)
applyTo: "**"
---

# Instruções do GitHub Copilot — Projeto Semear (Gestão Educacional e Streaming)

Responda sempre em **português do Brasil**: comentários, mensagens de commit, mensagens de erro para o usuário, nomes de testes e documentação. Siga as convenções da linguagem: tipos de domínio no singular, PascalCase em tipos e camelCase em métodos/variáveis onde aplicável. Use plurais para coleções, consultas que retornam listas, contagens e contratos que representem coleções; não altere contratos públicos sem plano de compatibilidade e migração.

## 1. Contexto do projeto

- **Natureza:** projeto acadêmico de gestão educacional e laboratório de estudo de streaming de dados. Prefira **clareza e didática**; analise desempenho e disponibilidade em proporção ao cenário. Separe sempre a configuração local de laboratório das premissas de produção.
- **Backend:** Java (OpenJDK Temurin 25 LTS) + Spring Boot 4.2.0. Pacote base: `semear.event.streaming`. Camadas: `model`, `repository`, `service`, `controller`.
- **Frontend:** React + TypeScript + Microsoft Fluent UI. Mapa com Google Maps (JavaScript API).
- **Banco:** PostgreSQL (banco `semeardb`, em container Docker). Em produção, o PostgreSQL do Render.
- **Mensageria:** Apache Kafka + Schema Registry + Kafka Connect (conector JDBC Sink), no Docker local.
- **Automação:** n8n (workflow que gera dados fictícios com Gemini e grava pela API).
- **API local:** `http://localhost:8090`. **Produção:** Render (deploy automático a partir do GitHub).
- **Endpoints existentes:** `/api/escolas`, `/api/enderecos-escolas`, `/api/avaliacoes-qualidade`, `/api/cursos`, `/api/professores`, `/api/alunos`, `/api/avaliacoes-alunos`.

## 2. Regras gerais para qualquer mudança

1. Faça mudanças **pequenas e revisáveis**. Não reescreva arquivos inteiros sem necessidade.
2. Não quebre os endpoints existentes. Se precisar mudar um contrato, mantenha compatibilidade ou explique a migração.
3. Toda alteração de comportamento acompanha **teste automatizado** (JUnit 5 no backend; Vitest/Testing Library no frontend).
4. Nunca coloque segredos no código: chaves do Google Maps/Gemini, senhas de banco, segredo do JWT. Use variáveis de ambiente (`${VAR}` no `application.properties`) e `.env` fora do Git.
5. Ao sugerir uma dependência nova, diga por que ela é necessária e prefira bibliotecas mantidas pelo ecossistema Spring.

## 3. Segurança (prioridade alta)

### Autenticação e autorização
- Use **Spring Security com JWT** (assinatura forte, ex.: HS256 com segredo longo vindo de variável de ambiente, ou RS256).
- O acesso administrativo é feito por **professores**: login por e-mail e senha, e todo professor pode ser administrador.
- Leituras públicas (GET) podem continuar abertas **somente** se isso for decisão explícita; escrita (POST, PUT, DELETE) exige perfil administrador.
- Configure `SecurityFilterChain` explícito, `SessionCreationPolicy.STATELESS` e `@PreAuthorize` nos métodos sensíveis.
- Token com expiração curta; considere refresh token apenas se houver necessidade real.

### Senhas e dados sensíveis
- Armazene senhas com **BCrypt** (`BCryptPasswordEncoder`). Nunca em texto puro.
- **Nunca devolva a senha (nem o hash) em respostas da API.** Mesmo sem criar um DTO completo de Professor, use `@JsonIgnore` no campo de senha, `@JsonProperty(access = WRITE_ONLY)` ou uma projeção/record de resposta mínima.
- Não registre senha, token ou chave de API em logs (nem no DevLogger).

### Validação e entrada
- Use **Bean Validation** (`@Valid`, `@NotBlank`, `@Email`, `@Size`) em todas as entradas.
- Evite SQL concatenado. Use Spring Data JPA ou consultas parametrizadas.
- Trate erros com `@RestControllerAdvice`, retornando um corpo padronizado (código, mensagem em português, campo) **sem expor stack trace**.

### CORS, HTTP e infraestrutura
- Configure **CORS** apenas para as origens conhecidas (localhost em desenvolvimento e o domínio do frontend no Render). Não use `*` em produção.
- Ative cabeçalhos de segurança do Spring Security e exija HTTPS em produção.
- Restrinja a chave do Google Maps por **domínio (HTTP referrer)** e por API habilitada, e a chave da Geocoding API por origem do servidor.
- Imagens Docker: versões fixas (sem `latest`), usuário não-root quando possível, portas expostas só quando necessárias.
- Rode verificação de dependências vulneráveis (OWASP Dependency-Check ou `mvn versions:display-dependency-updates`) e `npm audit`.

## 4. Arquitetura do backend

- Mantenha as camadas **controller → service → repository** sem pular camadas. Controllers finos, regra de negócio no service.
- Use `record` Java para DTOs de entrada e saída quando fizer sentido; injeção por **construtor** (sem `@Autowired` em campo).
- Transações com `@Transactional` no service, nunca no controller.
- Migrações de banco com **Flyway** em vez de `ddl-auto=update` em produção. Registre as mudanças de esquema em `db/migration`.
- Para o ENUM de tipo de localização: no PostgreSQL do projeto, `tipo_localizacao` é `varchar(10)` com `check` (`urbana`/`rural`). Mapeie com `@Enumerated(EnumType.STRING)` e mantenha o `check` no banco.
- Observabilidade: Spring Boot Actuator (`/actuator/health`), logs estruturados e correlação por ID de requisição.
- **Virtual Threads (Java 25):** trate-as como alternativa didática a avaliar para I/O bloqueante, não como requisito nem melhoria automática. Antes de adotá-las, explique ciclo de vida, cancelamento, limites de recursos, bibliotecas usadas e estado compartilhado; compare com o mecanismo atual e proponha medição proporcional.

## 5. Kafka, Schema Registry e Connect

### Fluxo do laboratório (não é uma arquitetura de produção presumida)
Nos módulos que usam o laboratório, os registros passam pelas etapas abaixo, com origem rastreável:

1. **Memória / virtual thread** (aguarda 60 s antes de transferir).
2. **Kafka** (tópico por módulo: escolas, endereços, cursos, professores etc.).
3. **PostgreSQL**.

Há dois caminhos de gravação configuráveis; confirme no código e no ambiente se cada um está ativo antes de descrevê-lo como validado:
- **Cenário 1:** a aplicação consome do Kafka e importa pelo botão da página `KafkaRegistros` (origem `APP`).
- **Cenário 2:** o **Kafka Connect (JDBC Sink)** grava direto (origem `CONNECT`).

Mantenha a coluna de **origem** e a coluna que indica se o registro está **sincronizado com o Kafka**. Não grave no PostgreSQL por fora desse fluxo nos módulos já migrados.

### Boas práticas
- **Um schema por módulo** no Schema Registry (Avro ou JSON Schema), com subject no padrão `<topico>-value`.
- Compatibilidade **BACKWARD** por padrão. Para campos novos, use valor default. Nunca remova campo obrigatório sem nova versão do contrato.
- Producer: avalie `acks=all`, idempotência e chave estável por entidade. Uma chave estável encaminha atualizações daquela chave à mesma partição e preserva sua ordem relativa; não existe ordem global entre partições. Confirme as configurações efetivas e compatibilidade de versão no produtor.
- O `LabConfig` usa 3 partições e fator de réplica 1, apropriado apenas ao cluster local atual. Isso não tolera perda de broker. Para propor HA, confirme tamanho/topologia do cluster, distribuição por zonas, `min.insync.replicas`, requisitos de disponibilidade e de perda de dados, recuperação e custo; não altere a configuração do laboratório automaticamente.
- Consumer: para novos fluxos, escolha commits alinhados à conclusão do processamento, retries limitados, classificação de erros e DLT com procedimento de replay. Explique efeitos sobre ordem e duplicatas. O leitor atual que atribui partições e varre desde o começo é didático, não um consumidor escalável de produção.
- Operações idempotentes no PostgreSQL (`INSERT ... ON CONFLICT DO UPDATE`), para que reprocessar uma mensagem não duplique dados.
- Nunca coloque dados sensíveis (senha, hash, token) em eventos Kafka.
- Configurações de Kafka e Schema Registry vêm de propriedades externas (`spring.kafka.*` ou propriedades próprias), nunca segredos fixos no código. Separe endereços e credenciais de laboratório dos de produção.
- Os containers do ambiente local devem se comunicar pela **rede Docker compartilhada**, usando nome do container e porta interna.

### Módulo de importação de schemas (SchemaRegistry.tsx e backend correspondente)
- Lê o JSON de um endpoint informado (ex.: `/api/professores`), gera o schema e permite **incluir, alterar, consultar e excluir** versões.
- Validar a URL informada: aceitar apenas hosts permitidos (lista de permissão) para evitar **SSRF**.
- Limitar tamanho da resposta lida e aplicar timeout.
- Exclusão de schema exige confirmação e perfil administrador.

## 6. Frontend (React + Fluent UI)

- Use **TypeScript estrito**, componentes funcionais e hooks. Evite `any`.
- Centralize chamadas HTTP em um cliente único (`api.ts`), com URL base vinda de `import.meta.env`, interceptor para o token JWT e tratamento padronizado de erros.
- **Erros da API devem ter tratamento claro:** mensagens em português, estados de carregamento, vazio e erro em todas as telas. Registre eventos relevantes no **DevLogger** (Central de Eventos e Auditoria).
- Guarde o JWT preferencialmente em memória (ou cookie `HttpOnly` se o backend suportar). Evite `localStorage` para tokens de longa duração.
- Proteja rotas administrativas com um componente `RotaProtegida`.
- Nunca use `dangerouslySetInnerHTML` com dados vindos da API.
- **Navegação:** mantenha rotas e menu coerentes (rota inicial `/` abre a página `Inicio`). Agrupe itens do menu por tema (Cadastros, Qualidade, Kafka/Estudos, CRM) para reduzir confusão.
- **Acessibilidade:** contraste alto, tamanho de fonte confortável, foco visível, rótulos em todos os campos, navegação por teclado e `aria-label` nos ícones. Siga as diretrizes WCAG 2.1 AA.
- Divida arquivos grandes (`Escolas.tsx`, `Dashboard.tsx`) em componentes menores e hooks reutilizáveis.

## 7. Banco de dados (PostgreSQL)

- Todas as tabelas com chave primária, chaves estrangeiras explícitas e índices nas colunas usadas em filtros e junções.
- Restrições (`NOT NULL`, `UNIQUE`, `CHECK`) no banco, não só na aplicação. Exemplo: `enderecosescolas.escolaid` é `NOT NULL`, com FK e `UNIQUE`.
- Usuário da aplicação com **privilégios mínimos** (sem `SUPERUSER`). Usuário separado para o Kafka Connect, com permissão apenas nas tabelas de destino.
- Backups e restauração documentados no README.

## 8. Docker, CI/CD e deploy

- Mantenha o `docker-compose.yml` com **profiles** (por exemplo `estudo` e `fraude`) para ligar só o que o laboratório precisa e economizar memória.
- Defina limites de memória e CPU por serviço e `healthcheck` nos containers principais.
- Pipeline no GitHub Actions: build, testes, análise de dependências e, só então, deploy no Render.
- Mantenha o README atualizado com: como subir o ambiente, variáveis de ambiente necessárias (sem valores reais), portas e como rodar os testes.

## 9. n8n e integrações externas

- O webhook do n8n (`/webhook/gerar-escolas`) deve exigir **token ou segredo compartilhado** em cabeçalho e validar o payload.
- O n8n grava na API usando credencial própria de administrador, guardada no cofre de credenciais do n8n.
- Dados gerados por IA são **fictícios** e devem ser identificados como tal. Não use dados pessoais reais.

## 10. Como o Copilot deve responder

- Antes de grandes mudanças, **liste o plano em passos curtos** e peça confirmação se houver risco de quebrar algo.
- Mostre o código **completo do arquivo alterado** quando a mudança tocar vários pontos; para mudanças pequenas, mostre apenas o trecho com contexto.
- Explique em português, de forma objetiva, o **porquê** de cada decisão de segurança ou arquitetura, pois este projeto também serve para estudo.
- Em tarefas de estudo, comece pela explicação conceitual e pelo vínculo com o código atual; ofereça pistas e exercícios progressivos. Em recomendações de produção, mostre falhas cobertas, pressupostos e trade-offs, sem chamar o laboratório de altamente disponível.
- Quando houver mais de uma opção, apresente prós e contras em poucas linhas e recomende uma.
- Se algo estiver ambíguo ou faltar informação (versão do Spring Boot, estrutura de pastas), pergunte em vez de supor.

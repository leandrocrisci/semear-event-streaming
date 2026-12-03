# Semear Event Streaming — Portal de Gestão Educacional

Aplicação web para gestão e acompanhamento de informações educacionais, com interface React e Fluent UI e uma API REST em Java com Spring Boot. O sistema reúne funcionalidades relacionadas a escolas, cursos, alunos, professores, avaliações, produtos, pedidos e indicadores alinhados ao ODS 4 — Educação de Qualidade. Também inclui um laboratório didático de streaming com Kafka, Avro, Schema Registry e Kafka Connect, separado dos fluxos transacionais da aplicação.

O CRM Educacional reutiliza os cadastros de escolas e cursos para registrar interações, acompanhamentos e ofertas/parcerias. As avaliações de escolas e cursos continuam disponíveis a partir da área CRM, sem remover suas rotas ou APIs.

## Tecnologias

- **Frontend:** React, TypeScript, Fluent UI e Vite
- **Aplicativo desktop:** WinUI 3, .NET 10 e WebView2
- **Backend:** Java, Spring Boot, Spring Web e Spring Data JPA
- **Banco de dados:** PostgreSQL (Render)
- **Build do backend:** Maven Wrapper

## Pré-requisitos

Instale e configure os seguintes itens antes de iniciar:

- **Java JDK 25.** O `pom.xml` compila o backend com Java 25.
- **Node.js e npm.** O npm é incluído na instalação do Node.js.
- Uma instância PostgreSQL, local ou hospedada no Render.
- Um terminal, como PowerShell, e um navegador atualizado.

Confira as instalações:

```powershell
java -version
node --version
npm --version
```

## Configuração do banco de dados

1. Crie ou selecione uma instância PostgreSQL. O nome `semeardb` é usado nos exemplos locais.
   Se já houver uma base com outro nome, atualize a URL da aplicação e dos conectores antes de iniciar; não exclua dados existentes.
2. Para preparar um banco local vazio, conecte-se a ele e execute `.sql/migration_004_crm_demo_seed.sql`. O script cria tabelas ausentes e insere dados fictícios de demonstração sem substituir registros com os mesmos IDs. Ele não remove tabelas; em uma base existente, confira o schema antes de executá-lo.

   O Hibernate está configurado com `spring.jpa.hibernate.ddl-auto=none`; por isso, o schema não é criado automaticamente pela aplicação. `.sql/script_tabelas_semeardb_postgresql.sql` remove e recria tabelas; não o execute em uma base com dados que queira preservar. `.sql/script_tabelas_semeardb.sql` é o dump original MySQL e não deve ser executado no PostgreSQL.
3. Configure as variáveis de ambiente do backend. Para o PostgreSQL no Docker local, ajuste host, porta, usuário e senha aos valores definidos no seu container:

   ```powershell
   $env:SPRING_DATASOURCE_URL = "jdbc:postgresql://localhost:5433/semeardb"
   $env:SPRING_DATASOURCE_USERNAME = "usuario-do-container"
   $env:SPRING_DATASOURCE_PASSWORD = "senha-do-container"
   $env:JWT_SECRET = "defina-uma-chave-segura-local"
   $env:ADMIN_EMAIL = "marina.oliveira@example.test"
   $env:ADMIN_SENHA = "defina-uma-senha-local-com-8-a-72-caracteres"
   $env:ADMIN_NOME = "Marina Oliveira"
   ```

   `ADMIN_EMAIL` e `ADMIN_SENHA` habilitam gravações no CRM; o e-mail de exemplo corresponde a um professor fictício já seedado e a senha deve ter 8 a 72 caracteres. Não grave credenciais no repositório. Defina as variáveis na mesma janela do PowerShell em que iniciar o backend; no Render, use a URL e as credenciais do serviço hospedado.

## Como executar

Abra **dois terminais PowerShell** na pasta raiz do projeto.

### 1. Backend — Spring Boot

No primeiro terminal:

```powershell
cd .\backendJava
.\mvnw.cmd spring-boot:run
```

O Maven Wrapper baixa as dependências necessárias na primeira execução. Mantenha esse terminal aberto enquanto usar a aplicação.

Para executar os testes ou gerar o pacote sem iniciar a aplicação:

```powershell
.\mvnw.cmd test
.\mvnw.cmd clean package
```

### 2. Frontend — React, Vite e Fluent UI

No segundo terminal:

```powershell
cd .\frontendWeb
npm ci
npm run dev
```

Abra no navegador o endereço mostrado pelo Vite, normalmente `http://localhost:5174`.

Para gerar a versão de produção do frontend:

```powershell
npm run build
```

> **Observação:** este frontend utiliza **Vite** (configurado em `frontendWeb/vite.config.ts`), não Create React App (CRA). Por isso, os comandos corretos são `npm run dev` e `npm run build`, não `npm start`.

## Portas e comunicação

| Serviço | Porta | Endereço local | Configuração |
|---|---:|---|---|
| Frontend Vite | `5174` | `http://localhost:5174` | `frontendWeb/vite.config.ts` |
| API Spring Boot | `8090` | `http://localhost:8090` | `backendJava/src/main/resources/application.properties` |
| PostgreSQL | `5433` | Docker local ou host do Render | `SPRING_DATASOURCE_URL` |

O Vite encaminha as requisições iniciadas por `/api` para `http://localhost:8090`. Assim, mantenha backend e frontend executando ao mesmo tempo. Se a porta `5174` já estiver ocupada, o Vite poderá escolher outra porta e informá-la no terminal.

## Laboratório Kafka

O repositório não inclui um `docker-compose.yml` para Kafka. Para estudar o laboratório, inicie Kafka e Schema Registry separadamente e configure os endereços no ambiente. Os valores padrão da aplicação são `localhost:9092` e `http://localhost:8081`, sem autenticação; são conveniências locais, não uma configuração de produção. O Kafka Connect e os exemplos de JDBC Sink também dependem de uma instalação externa.

| Recurso | Endereço pelo computador |
|---|---|
| Kafka | `localhost:9092` |
| Schema Registry | `http://localhost:8081` |
| Kafka Connect | `http://localhost:8083` |
| Kafka UI | `http://localhost:8080` |

Os schemas Avro do laboratório usam o namespace `semear.lab`. Se já houver versões registradas, valide a compatibilidade antes de publicar os schemas atualizados; a mudança de namespace pode exigir uma estratégia de migração do subject. Não exclua versões existentes automaticamente.

## VS Code, nomenclatura e documentação

O workspace recomenda extensões em `.vscode/extensions.json` e mantém preferências do projeto em `.vscode/settings.json`. Instruções para o Copilot ficam em `.github/` e `.copilot/`; não coloque credenciais nesses arquivos. Consulte [os padrões de nomenclatura](documentacao/padroes-de-nomenclatura.md) para convenções Java, TypeScript e C# e regras de compatibilidade de contratos.

O workflow `.github/workflows/docs-sync.yml` compila e publica `documentacao/` no GitHub Pages após alterações na branch `main`; em pull requests, apenas compila o site. Para habilitar a publicação, selecione **Settings > Pages > Build and deployment > Source: GitHub Actions**.

## Estrutura do projeto

```text
.
├── backendJava/       # API Spring Boot, integração Kafka e Azure Function
├── frontendWeb/       # Aplicação web React e site de documentação Docusaurus
├── FrontWinUI3/       # Aplicativo desktop WinUI 3
├── FrontWinUI3.Tests/ # Testes da Azure Function
├── .sql/              # Scripts e exemplos SQL
├── documentacao/      # Documentação publicada no GitHub Pages
├── .github/           # Instruções, habilidades e workflows
├── .copilot/          # Contexto, agentes e documentação de apoio
└── .vscode/           # Recomendações e configurações do workspace
```

## Aplicativo desktop e testes

O aplicativo WinUI 3 e a Azure Function exigem Windows e o .NET 10 SDK. Para compilar o aplicativo e executar os testes da Function:

```powershell
dotnet build .\FrontWinUI3\FrontWinUI3.csproj
dotnet test .\FrontWinUI3.Tests\FrontWinUI3.Tests.csproj
```

Para validar o frontend, execute na pasta `frontendWeb`:

```powershell
npm run lint
npm run build
```

O site Docusaurus separado fica em `frontendWeb/docs-site`; execute `cd .\frontendWeb\docs-site`, `npm ci` e `npm run build` nessa pasta para compilá-lo. A publicação do GitHub Pages descrita acima usa `documentacao/`.

## Solução de problemas

- **Erro ao conectar ao PostgreSQL:** confirme que o banco está ativo, que a URL JDBC começa com `jdbc:postgresql://` e que `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME` e `SPRING_DATASOURCE_PASSWORD` estão configuradas.
- **Erro de conexão do frontend com a API:** verifique se o backend está ativo na porta `8090` e se o frontend está usando a configuração de proxy do Vite.
- **Porta em uso:** encerre o processo que está usando a porta configurada ou ajuste a configuração correspondente. Se a porta `5174` estiver ocupada, confira no terminal qual endereço o Vite selecionou.
- **Java incompatível:** confirme que o terminal está usando JDK 25 com `java -version`.

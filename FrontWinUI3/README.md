# FrontWinUI3 — Semear

Aplicativo desktop WinUI 3 nativo (.NET 10/C#). O WinUI usa um navegador lateral que acompanha a organização principal do frontend React: página inicial, dashboard, ODS 4, cadastros, suprimentos, acompanhamento, automação e projeto.

O panorama mantém os quatro KPIs, busca por escola/endereço, seleção no mapa e os indicadores de qualidade, perfil demográfico, deslocamento e transporte. Os cadastros consultam os endpoints públicos da API Java em uma tela comum de registros.

## Arquitetura

- O cliente consulta `GET /api/dashboard/geoprocessamento` na API Spring Boot.
- A API Java encaminha a solicitação para uma Azure Function protegida por chave; a chave fica somente na configuração do servidor Java.
- A Azure Function consulta as listas públicas da API Java (`escolas`, `alunos`, `enderecos-escolas` e `avaliacoes-qualidade`) e executa as agregações.
- O mapa Azure Maps é exibido em WebView2 com estilo de imagens aéreas. Não inclui Street View.
- O SDK do mapa recebe tokens Entra de curta duração via Java/Function; o cliente não contém subscription key nem chave de Function.

## Configuração local

1. Inicie o PostgreSQL e a API Java, configurada como no README da raiz.
2. Copie `appsettings.example.json` para `appsettings.json` nesta pasta e configure o `AzureMaps:ClientId` público da conta Azure Maps. O arquivo `appsettings.json` é local e não deve ser versionado. Também é possível usar `JAVA_API_BASE_URL` e `AZURE_MAPS_CLIENT_ID`.
3. Configure e inicie a Azure Function conforme `AzureGeoprocessing/README.md`.
4. Configure no backend Java `AZURE_GEO_FUNCTION_URL`, `AZURE_MAPS_TOKEN_FUNCTION_URL` e `AZURE_GEO_FUNCTION_KEY`.
5. Execute `dotnet run --project FrontWinUI3.csproj`.

Requisitos: Windows 10 versão 2004 (build 19041) ou posterior, .NET 10 SDK e Microsoft Edge WebView2 Runtime. A primeira execução precisa de internet para carregar o Azure Maps Web SDK.

Nenhum recurso Azure é criado por este projeto. Em produção, habilite identidade gerenciada na Function e atribua à conta de mapas a função **Azure Maps Search and Render Data Reader**; configure o ID de cliente da conta e as URLs/chave da Function somente no backend. Configure também limites de acesso/consumo e TLS.

Para validar as métricas e a compatibilidade do formato do dashboard, execute `dotnet test ..\FrontWinUI3.Tests\FrontWinUI3.Tests.csproj`.

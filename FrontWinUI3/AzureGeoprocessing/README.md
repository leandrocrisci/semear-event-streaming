# AzureGeoprocessing

Azure Functions v4, modelo .NET isolated, que reproduz as agregações do dashboard do React no servidor. A função faz quatro consultas GET à API Java e devolve escolas, indicadores e KPIs no mesmo contrato esperado pelo cliente WinUI.

## Segurança e configuração

- O gatilho usa `AuthorizationLevel.Function`.
- A chave de função fica apenas no ambiente servidor da API Java (`AZURE_GEO_FUNCTION_KEY`); nunca a inclua no aplicativo desktop ou no repositório.
- `API_BASE_URL` deve apontar para a API Java incluindo `/api`, por exemplo `https://webservice-xirs.onrender.com/api`.
- `AZURE_MAPS_CLIENT_ID` é o ID público da conta Azure Maps. A Function usa `DefaultAzureCredential`: identidade gerenciada na nuvem e credencial do Azure CLI/Visual Studio no desenvolvimento local.
- Atribua à identidade gerenciada da Function o papel **Azure Maps Search and Render Data Reader** no escopo da conta Azure Maps. O endpoint `maps/token` emite tokens Entra de curta duração, sem expor chaves compartilhadas no cliente.
- O código da API Java encaminha `GET /api/dashboard/geoprocessamento` para `GET <AZURE_GEO_FUNCTION_URL>` e injeta o header `x-functions-key`.
- Configure `local.settings.json` com base em `local.settings.example.json`; ele é ignorado pelo Git.
- Os endpoints Java chamados pela Function são leituras públicas no backend atual.

## Executar localmente

Use .NET 10 SDK, Azure Functions Core Tools v4 e Azurite. Entre no Azure com `az login` usando uma identidade que tenha o papel de leitura e, com a API Java ativa:

```powershell
Copy-Item local.settings.example.json local.settings.json
func start
```

Configure no backend Java `AZURE_GEO_FUNCTION_URL=http://localhost:7071/api/dashboard/escolas`, `AZURE_MAPS_TOKEN_FUNCTION_URL=http://localhost:7071/api/maps/token` e `AZURE_GEO_FUNCTION_KEY` com uma chave local da Function. A resposta do dashboard deve estar disponível em `GET http://localhost:8090/api/dashboard/geoprocessamento`.

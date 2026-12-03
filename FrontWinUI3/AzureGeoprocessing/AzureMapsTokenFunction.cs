using System.Net;
using Azure.Core;
using Azure.Identity;
using Microsoft.Azure.Functions.Worker;
using Microsoft.Azure.Functions.Worker.Http;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace AzureGeoprocessing.Functions;

public sealed class AzureMapsTokenFunction(
    IConfiguration configuration,
    ILogger<AzureMapsTokenFunction> logger)
{
    private static readonly TokenRequestContext MapsScope = new(["https://atlas.microsoft.com/.default"]);
    private readonly DefaultAzureCredential _credential = new();

    [Function("AzureMapsToken")]
    public async Task<HttpResponseData> Run(
        [HttpTrigger(AuthorizationLevel.Function, "get", Route = "maps/token")] HttpRequestData request,
        FunctionContext context)
    {
        if (string.IsNullOrWhiteSpace(configuration["AZURE_MAPS_CLIENT_ID"]))
        {
            logger.LogError("A configuração AZURE_MAPS_CLIENT_ID não foi definida.");
            var invalidConfiguration = request.CreateResponse(HttpStatusCode.ServiceUnavailable);
            await invalidConfiguration.WriteStringAsync("A conta Azure Maps não está configurada.");
            return invalidConfiguration;
        }

        try
        {
            var accessToken = await _credential.GetTokenAsync(MapsScope, context.CancellationToken);
            var response = request.CreateResponse(HttpStatusCode.OK);
            response.Headers.Add("Content-Type", "text/plain; charset=utf-8");
            response.Headers.Add("Cache-Control", "no-store");
            response.Headers.Add("Pragma", "no-cache");
            await response.WriteStringAsync(accessToken.Token, context.CancellationToken);
            return response;
        }
        catch (AuthenticationFailedException exception)
        {
            logger.LogError(exception, "Não foi possível obter um token Entra para a conta Azure Maps.");
            var unavailable = request.CreateResponse(HttpStatusCode.ServiceUnavailable);
            await unavailable.WriteStringAsync("A identidade da Function não está autorizada a usar o Azure Maps.");
            return unavailable;
        }
    }
}

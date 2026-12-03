using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using AzureGeoprocessing;
using Microsoft.Azure.Functions.Worker;
using Microsoft.Azure.Functions.Worker.Http;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace AzureGeoprocessing.Functions;

public sealed class DashboardFunction(
    IHttpClientFactory httpClientFactory,
    IConfiguration configuration,
    ILogger<DashboardFunction> logger)
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
    {
        PropertyNameCaseInsensitive = true
    };

    [Function("DashboardEscolas")]
    public async Task<HttpResponseData> Run(
        [HttpTrigger(AuthorizationLevel.Function, "get", Route = "dashboard/escolas")] HttpRequestData request,
        FunctionContext context)
    {
        var apiBaseUrl = configuration["API_BASE_URL"];
        if (!Uri.TryCreate(apiBaseUrl, UriKind.Absolute, out var apiBaseUri)
            || (apiBaseUri.Scheme != Uri.UriSchemeHttp && apiBaseUri.Scheme != Uri.UriSchemeHttps))
        {
            logger.LogError("A configuração API_BASE_URL não contém uma URL HTTP(S) válida.");
            var invalidConfiguration = request.CreateResponse(HttpStatusCode.ServiceUnavailable);
            await invalidConfiguration.WriteAsJsonAsync(new { message = "A API de origem não está configurada." });
            return invalidConfiguration;
        }
        apiBaseUri = new Uri(apiBaseUri.AbsoluteUri.TrimEnd('/') + "/", UriKind.Absolute);

        try
        {
            var client = httpClientFactory.CreateClient("JavaApi");
            var schoolsTask = FetchAsync<ApiEscola>(client, apiBaseUri, "escolas", context.CancellationToken);
            var studentsTask = FetchAsync<ApiAluno>(client, apiBaseUri, "alunos", context.CancellationToken);
            var addressesTask = FetchAsync<ApiEndereco>(client, apiBaseUri, "enderecos-escolas", context.CancellationToken);
            var ratingsTask = FetchAsync<ApiAvaliacao>(client, apiBaseUri, "avaliacoes-qualidade", context.CancellationToken);
            await Task.WhenAll((Task)schoolsTask, studentsTask, addressesTask, ratingsTask);

            var dashboard = DashboardAggregator.Aggregate(
                await schoolsTask,
                await studentsTask,
                await addressesTask,
                await ratingsTask);

            var response = request.CreateResponse(HttpStatusCode.OK);
            response.Headers.Add("Content-Type", "application/json; charset=utf-8");
            await response.WriteStringAsync(
                JsonSerializer.Serialize(dashboard, JsonOptions),
                context.CancellationToken);
            return response;
        }
        catch (HttpRequestException exception)
        {
            logger.LogError(exception, "A API Java não respondeu ao processamento geoespacial.");
            var unavailable = request.CreateResponse(HttpStatusCode.BadGateway);
            await unavailable.WriteAsJsonAsync(new { message = "Não foi possível consultar os dados da API Java." });
            return unavailable;
        }
        catch (JsonException exception)
        {
            logger.LogError(exception, "A API Java retornou dados inválidos para o dashboard.");
            var invalidData = request.CreateResponse(HttpStatusCode.BadGateway);
            await invalidData.WriteAsJsonAsync(new { message = "A API Java retornou dados em formato inválido." });
            return invalidData;
        }
    }

    private static async Task<T[]> FetchAsync<T>(
        HttpClient client,
        Uri apiBaseUri,
        string endpoint,
        CancellationToken cancellationToken)
    {
        for (var attempt = 0; attempt < 3; attempt++)
        {
            try
            {
                using var response = await client.GetAsync(new Uri(apiBaseUri, endpoint), cancellationToken);
                if (DeveTentarNovamente(response.StatusCode) && attempt < 2)
                {
                    await Task.Delay(ObterAtraso(response, attempt), cancellationToken);
                    continue;
                }

                response.EnsureSuccessStatusCode();
                await using var stream = await response.Content.ReadAsStreamAsync(cancellationToken);
                return await JsonSerializer.DeserializeAsync<T[]>(stream, JsonOptions, cancellationToken)
                    ?? throw new JsonException($"A resposta de {endpoint} estava vazia.");
            }
            catch (HttpRequestException) when (attempt < 2)
            {
                await Task.Delay(TimeSpan.FromMilliseconds(250 * (1 << attempt)), cancellationToken);
            }
            catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested && attempt < 2)
            {
                await Task.Delay(TimeSpan.FromMilliseconds(250 * (1 << attempt)), cancellationToken);
            }
        }

        throw new InvalidOperationException($"A consulta a {endpoint} terminou sem uma resposta.");
    }

    private static bool DeveTentarNovamente(HttpStatusCode statusCode) =>
        statusCode == HttpStatusCode.RequestTimeout
        || (int)statusCode == 429
        || (int)statusCode >= 500;

    private static TimeSpan ObterAtraso(HttpResponseMessage response, int attempt)
    {
        var fallback = TimeSpan.FromMilliseconds(250 * (1 << attempt));
        var retryAfter = response.Headers.RetryAfter?.Delta
            ?? (response.Headers.RetryAfter?.Date is DateTimeOffset retryDate
                ? retryDate - DateTimeOffset.UtcNow
                : fallback);

        if (retryAfter < TimeSpan.Zero)
        {
            return TimeSpan.Zero;
        }

        return retryAfter > TimeSpan.FromSeconds(5)
            ? TimeSpan.FromSeconds(5)
            : retryAfter;
    }
}

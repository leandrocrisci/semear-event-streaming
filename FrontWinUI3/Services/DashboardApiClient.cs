using System.Net.Http.Json;
using System.Text.Json;
using FrontWinUI3.Models;

namespace FrontWinUI3.Services;

public sealed class DashboardApiClient
{
    private static readonly HttpClient HttpClient = new()
    {
        Timeout = TimeSpan.FromSeconds(45)
    };

    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
    {
        PropertyNameCaseInsensitive = true
    };

    private readonly Uri _apiBaseUri;

    public DashboardApiClient(string apiBaseUrl)
    {
        _apiBaseUri = new Uri($"{apiBaseUrl.TrimEnd('/')}/", UriKind.Absolute);
    }

    public async Task<DashboardResult> GetDashboardAsync(CancellationToken cancellationToken = default)
    {
        using var response = await HttpClient.GetAsync(
            new Uri(_apiBaseUri, "dashboard/geoprocessamento"),
            cancellationToken);
        response.EnsureSuccessStatusCode();

        await using var stream = await response.Content.ReadAsStreamAsync(cancellationToken);
        var dashboard = await JsonSerializer.DeserializeAsync<DashboardResult>(stream, JsonOptions, cancellationToken);
        return dashboard ?? throw new InvalidDataException("A resposta do dashboard está vazia.");
    }

    public async Task<string> GetAzureMapsTokenAsync(CancellationToken cancellationToken = default)
    {
        using var response = await HttpClient.GetAsync(
            new Uri(_apiBaseUri, "dashboard/maps-token"),
            cancellationToken);
        response.EnsureSuccessStatusCode();
        var token = await response.Content.ReadAsStringAsync(cancellationToken);
        return string.IsNullOrWhiteSpace(token)
            ? throw new InvalidDataException("O serviço de autenticação do mapa retornou um token vazio.")
            : token;
    }

    public async Task<string> GetRawAsync(string endpoint, CancellationToken cancellationToken = default)
    {
        using var response = await HttpClient.GetAsync(
            new Uri(_apiBaseUri, endpoint.TrimStart('/')),
            cancellationToken);
        response.EnsureSuccessStatusCode();
        return await response.Content.ReadAsStringAsync(cancellationToken);
    }
}

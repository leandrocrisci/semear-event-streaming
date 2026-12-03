using System.Text.Json;

namespace FrontWinUI3.Services;

public sealed record ClientConfiguration(string JavaApiBaseUrl, string AzureMapsClientId)
{
    public static ClientConfiguration Load()
    {
        var configPath = new[]
            {
                Path.Combine(AppContext.BaseDirectory, "appsettings.json"),
                Path.Combine(Environment.CurrentDirectory, "appsettings.json")
            }
            .FirstOrDefault(File.Exists);
        using var document = configPath is not null
            ? JsonDocument.Parse(File.ReadAllText(configPath))
            : JsonDocument.Parse("{}");

        var apiUrl = Environment.GetEnvironmentVariable("JAVA_API_BASE_URL")
            ?? ReadValue(document.RootElement, "JavaApi", "BaseUrl")
            ?? "http://localhost:8090/api";
        var mapsClientId = Environment.GetEnvironmentVariable("AZURE_MAPS_CLIENT_ID")
            ?? ReadValue(document.RootElement, "AzureMaps", "ClientId")
            ?? string.Empty;

        if (!Uri.TryCreate(apiUrl, UriKind.Absolute, out var apiUri)
            || (apiUri.Scheme != Uri.UriSchemeHttp && apiUri.Scheme != Uri.UriSchemeHttps))
        {
            throw new InvalidDataException("JavaApi:BaseUrl deve ser uma URL HTTP ou HTTPS válida.");
        }

        return new ClientConfiguration(apiUrl.TrimEnd('/'), mapsClientId);
    }

    private static string? ReadValue(JsonElement root, string section, string property)
    {
        if (root.TryGetProperty(section, out var sectionValue)
            && sectionValue.ValueKind == JsonValueKind.Object
            && sectionValue.TryGetProperty(property, out var value)
            && value.ValueKind == JsonValueKind.String)
        {
            return value.GetString();
        }

        return null;
    }
}

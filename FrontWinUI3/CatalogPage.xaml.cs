using System.Text.Json;
using FrontWinUI3.Services;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using Microsoft.UI.Xaml.Navigation;

namespace FrontWinUI3;

public sealed partial class CatalogPage : Page
{
    private readonly DashboardApiClient _apiClient;
    private string _route = "escolas";
    private bool _loaded;

    private static readonly Dictionary<string, (string Endpoint, string Title, string Subtitle)> Routes = new()
    {
        ["escolas"] = ("escolas", "Escolas", "Cadastre e consulte a rede de escolas."),
        ["cursos"] = ("cursos", "Cursos", "Consulte os cursos vinculados às escolas."),
        ["alunos"] = ("alunos", "Alunos", "Consulte indicadores de deslocamento dos alunos."),
        ["crm"] = ("crm/interacoes", "CRM Educacional", "Interações registradas pela equipe educacional."),
        ["professores"] = ("professores", "Professores", "Consulte o corpo docente por escola."),
        ["enderecos"] = ("enderecos-escolas", "Endereços", "Consulte os endereços e suas coordenadas."),
        ["av-cursos"] = ("avaliacoes-cursos", "Avaliações de cursos", "Avaliações de cursos em escala de 0 a 10."),
        ["av-qualidade"] = ("avaliacoes-qualidade", "Avaliações de qualidade", "Avaliações das escolas em escala de 1 a 5."),
        ["produtos"] = ("produtos", "Produtos", "Catálogo de materiais escolares."),
        ["pedidos"] = ("pedidos", "Pedidos", "Compras e pedidos registrados."),
        ["progressos"] = ("progressos", "Relatório gerencial", "Progresso e acompanhamento dos alunos.")
    };

    public CatalogPage()
    {
        InitializeComponent();
        var configuration = ClientConfiguration.Load();
        _apiClient = new DashboardApiClient(configuration.JavaApiBaseUrl);
    }

    protected override void OnNavigatedTo(NavigationEventArgs e)
    {
        if (e.Parameter is string route)
        {
            _route = route;
            _loaded = false;
            if (IsLoaded)
            {
                _ = LoadAsync();
            }
        }
        base.OnNavigatedTo(e);
    }

    private async void Page_Loaded(object sender, RoutedEventArgs e)
    {
        if (_loaded)
        {
            return;
        }
        _loaded = true;
        await LoadAsync();
    }

    private async void RefreshButton_Click(object sender, RoutedEventArgs e) => await LoadAsync();

    private async Task LoadAsync()
    {
        LoadingRing.IsActive = true;
        RefreshButton.IsEnabled = false;
        try
        {
            var route = Routes.ContainsKey(_route) ? _route : "escolas";
            var descriptor = Routes[route];
            PageTitle.Text = descriptor.Title;
            PageSubtitle.Text = descriptor.Subtitle;
            var raw = await _apiClient.GetRawAsync(descriptor.Endpoint);
            using var document = JsonDocument.Parse(raw);
            var items = document.RootElement.ValueKind == JsonValueKind.Array
                ? document.RootElement.EnumerateArray()
                    .Select(item => JsonSerializer.Serialize(item, new JsonSerializerOptions { WriteIndented = true }))
                    .ToArray()
                : [JsonSerializer.Serialize(document.RootElement, new JsonSerializerOptions { WriteIndented = true })];
            ItemsList.ItemsSource = items.Length == 0
                ? new[] { "Nenhum registro encontrado." }
                : items;
        }
        catch (Exception exception) when (exception is HttpRequestException or TaskCanceledException or JsonException)
        {
            PageSubtitle.Text = "Não foi possível carregar os dados da API. Verifique se o backend está acessível.";
            ItemsList.ItemsSource = new[] { "Falha ao consultar a API Spring Boot." };
        }
        finally
        {
            LoadingRing.IsActive = false;
            RefreshButton.IsEnabled = true;
        }
    }
}

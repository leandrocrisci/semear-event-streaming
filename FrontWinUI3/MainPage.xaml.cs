using System.Globalization;
using System.Text.Json;
using FrontWinUI3.Models;
using FrontWinUI3.Services;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using Microsoft.Web.WebView2.Core;

namespace FrontWinUI3;

public sealed partial class MainPage : Page
{
    private static readonly JsonSerializerOptions MapJsonOptions = new(JsonSerializerDefaults.Web);
    private readonly ClientConfiguration _configuration = ClientConfiguration.Load();
    private readonly DashboardApiClient _apiClient;
    private IReadOnlyList<EscolaGeo> _schools = [];
    private bool _initialized;

    public MainPage()
    {
        InitializeComponent();
        _apiClient = new DashboardApiClient(_configuration.JavaApiBaseUrl);
    }

    private async void Page_Loaded(object sender, RoutedEventArgs e)
    {
        if (_initialized)
        {
            return;
        }

        _initialized = true;
        await Task.WhenAll(InitializeMapAsync(), RefreshDashboardAsync());
    }

    private async Task InitializeMapAsync()
    {
        try
        {
            await MapView.EnsureCoreWebView2Async();
            MapView.CoreWebView2.WebMessageReceived += MapView_WebMessageReceived;
            MapView.NavigationCompleted += MapView_NavigationCompleted;
            MapView.Source = new Uri(Path.Combine(AppContext.BaseDirectory, "Map", "index.html"));
        }
        catch (System.Runtime.InteropServices.COMException)
        {
            MapConfigText.Text = "O WebView2 Runtime não está disponível. Instale o Microsoft Edge WebView2 Runtime e reinicie o aplicativo.";
            MapConfigPanel.Visibility = Visibility.Visible;
        }
    }

    private async void MapView_NavigationCompleted(WebView2 sender, CoreWebView2NavigationCompletedEventArgs args)
    {
        if (!args.IsSuccess)
        {
            MapConfigText.Text = "Não foi possível carregar o Azure Maps. Verifique a conexão com a internet.";
            MapConfigPanel.Visibility = Visibility.Visible;
            return;
        }

        try
        {
            var clientId = JsonSerializer.Serialize(_configuration.AzureMapsClientId);
            await MapView.ExecuteScriptAsync($"window.configureMap({clientId});");
            if (string.IsNullOrWhiteSpace(_configuration.AzureMapsClientId))
            {
                MapConfigText.Text = "Configure AzureMaps.ClientId em appsettings.json e a identidade/Function Azure para habilitar o mapa.";
                MapConfigPanel.Visibility = Visibility.Visible;
            }
            else
            {
                MapConfigPanel.Visibility = Visibility.Collapsed;
                await RenderSchoolsOnMapAsync();
            }
        }
        catch (System.Runtime.InteropServices.COMException)
        {
            MapConfigText.Text = "O mapa não respondeu. Verifique a configuração do Azure Maps e tente atualizar.";
            MapConfigPanel.Visibility = Visibility.Visible;
        }
    }

    private async void MapView_WebMessageReceived(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        using var message = JsonDocument.Parse(e.WebMessageAsJson);
        if (!message.RootElement.TryGetProperty("type", out var type))
        {
            return;
        }

        if (type.GetString() == "mapsToken"
            && message.RootElement.TryGetProperty("requestId", out var requestIdElement)
            && requestIdElement.TryGetInt32(out var requestId))
        {
            await HandleMapsTokenRequestAsync(requestId);
            return;
        }

        if (type.GetString() == "mapsAuthError")
        {
            MapConfigText.Text = "Não foi possível autenticar o Azure Maps. Verifique a identidade gerenciada da Function e a função Azure Maps Search and Render Data Reader.";
            MapConfigPanel.Visibility = Visibility.Visible;
            return;
        }

        if (type.GetString() == "schoolSelected"
            && message.RootElement.TryGetProperty("id", out var id)
            && id.TryGetInt64(out var schoolId))
        {
            SelectSchool(schoolId);
            await SetSelectedSchoolOnMapAsync(schoolId);
        }
    }

    private async Task HandleMapsTokenRequestAsync(int requestId)
    {
        try
        {
            var token = await _apiClient.GetAzureMapsTokenAsync();
            await ResolveMapsTokenAsync(requestId, token, null);
        }
        catch (HttpRequestException)
        {
            await ResolveMapsTokenAsync(requestId, null, "Não foi possível obter o token Azure Maps pelo backend.");
        }
        catch (TaskCanceledException)
        {
            await ResolveMapsTokenAsync(requestId, null, "A solicitação do token Azure Maps excedeu o tempo limite.");
        }
        catch (InvalidDataException)
        {
            await ResolveMapsTokenAsync(requestId, null, "O backend retornou um token Azure Maps inválido.");
        }
    }

    private async Task ResolveMapsTokenAsync(int requestId, string? token, string? error)
    {
        var tokenJson = JsonSerializer.Serialize(token);
        var errorJson = JsonSerializer.Serialize(error);
        await MapView.ExecuteScriptAsync(
            $"window.resolveMapsToken({requestId}, {tokenJson}, {errorJson});");
    }

    private async void RefreshButton_Click(object sender, RoutedEventArgs e) => await RefreshDashboardAsync();

    private async Task RefreshDashboardAsync()
    {
        LoadingRing.IsActive = true;
        RefreshButton.IsEnabled = false;
        StatusText.Text = "Atualizando indicadores...";

        try
        {
            var dashboard = await _apiClient.GetDashboardAsync();
            _schools = dashboard.Escolas;
            RenderKpis(dashboard.Kpis);
            UpdateSchoolList();
            await RenderSchoolsOnMapAsync();
            StatusText.Text = $"Atualizado às {DateTime.Now.ToString("HH:mm", CultureInfo.CurrentCulture)}";
        }
        catch (HttpRequestException)
        {
            StatusText.Text = "Falha ao consultar os serviços.";
            ListaResumoText.Text = "Verifique se a API Java e a Azure Function estão acessíveis e configuradas.";
            ListaVaziaText.Visibility = Visibility.Visible;
        }
        catch (TaskCanceledException)
        {
            StatusText.Text = "A consulta excedeu o tempo limite.";
            ListaResumoText.Text = "Tente novamente quando a API Java e a Azure Function estiverem disponíveis.";
            ListaVaziaText.Visibility = Visibility.Visible;
        }
        catch (JsonException)
        {
            StatusText.Text = "Resposta inválida.";
            ListaResumoText.Text = "A resposta do endpoint de geoprocessamento não está no formato esperado.";
            ListaVaziaText.Visibility = Visibility.Visible;
        }
        catch (InvalidDataException)
        {
            StatusText.Text = "Resposta incompleta.";
            ListaResumoText.Text = "O endpoint de geoprocessamento retornou dados incompletos.";
            ListaVaziaText.Visibility = Visibility.Visible;
        }
        finally
        {
            LoadingRing.IsActive = false;
            RefreshButton.IsEnabled = true;
        }
    }

    private void RenderKpis(ResumoGlobal kpis)
    {
        TotalEscolasText.Text = kpis.TotalEscolas.ToString("N0", CultureInfo.CurrentCulture);
        EscolasNoMapaText.Text = $"{kpis.EscolasNoMapa:N0} localizadas no mapa";
        TotalAlunosText.Text = kpis.TotalAlunos.ToString("N0", CultureInfo.CurrentCulture);
        NotaMediaText.Text = kpis.NotaMediaGeral is double rating
            ? $"{rating.ToString("F1", CultureInfo.CurrentCulture)} / 5"
            : "—";
        EscolasAvaliadasText.Text = $"{kpis.EscolasAvaliadas:N0} de {kpis.TotalEscolas:N0} escolas avaliadas";
        PercentualRuralText.Text = $"{kpis.PercentualRural}%";
        AlunosRuraisText.Text = $"{kpis.AlunosRurais:N0} de {kpis.TotalAlunos:N0} alunos";
        SemLocalizacaoText.Text = $"{kpis.TotalEscolas - kpis.EscolasNoMapa:N0} escola(s) sem localização no mapa. Cadastre coordenadas no endereço da escola.";
        SemLocalizacaoText.Visibility = kpis.TotalEscolas > kpis.EscolasNoMapa
            ? Visibility.Visible
            : Visibility.Collapsed;
    }

    private void UpdateSchoolList()
    {
        var query = SearchBox.Text.Trim();
        var filtered = _schools
            .Where(school =>
                school.Latitude.HasValue
                && school.Longitude.HasValue
                && (query.Length == 0
                    || school.Nome.Contains(query, StringComparison.CurrentCultureIgnoreCase)
                    || school.EnderecoFormatado.Contains(query, StringComparison.CurrentCultureIgnoreCase)))
            .OrderBy(school => school.Nome, StringComparer.CurrentCultureIgnoreCase)
            .ToArray();

        SchoolListView.ItemsSource = filtered;
        ListaResumoText.Text = $"{filtered.Length:N0} escola(s) encontrada(s). Selecione uma para ver os indicadores.";
        ListaVaziaText.Visibility = filtered.Length == 0 ? Visibility.Visible : Visibility.Collapsed;
    }

    private void SearchBox_TextChanged(object sender, TextChangedEventArgs e) => UpdateSchoolList();

    private async void SchoolListView_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (SchoolListView.SelectedItem is EscolaGeo school)
        {
            SelectSchool(school.Id);
            await SetSelectedSchoolOnMapAsync(school.Id);
        }
    }

    private void SelectSchool(long schoolId)
    {
        var school = _schools.FirstOrDefault(item => item.Id == schoolId);
        if (school is null)
        {
            return;
        }

        SchoolListPanel.Visibility = Visibility.Collapsed;
        SchoolDetailPanel.Visibility = Visibility.Visible;
        SelectedSchoolName.Text = school.Nome;
        SelectedSchoolAddress.Text = school.EnderecoFormatado;
        SelectedSchoolType.Text = school.Tipo;
        SelectedSchoolRating.Text = school.Estatisticas.NotaQualidadeMedia == "Sem avaliação"
            ? "Sem avaliação"
            : $"{school.Estatisticas.NotaQualidadeMedia} / 5";
        SelectedStudentTotal.Text = $"Alunos vinculados: {school.Estatisticas.TotalAlunos:N0}";
        SelectedUrbanStudents.Text = $"Zona urbana: {school.Estatisticas.AlunosUrbanos:N0} alunos";
        SelectedRuralStudents.Text = $"Zona rural: {school.Estatisticas.AlunosRurais:N0} alunos ({school.Estatisticas.PercentualRural}%)";
        SelectedAverageDistance.Text = $"Distância média residencial: {school.Estatisticas.DistanciaMedia} km";
        SelectedMaximumDistance.Text = $"Maior distância registrada: {school.Estatisticas.DistanciaMaxima} km";
        SelectedAverageTime.Text = $"Tempo médio de trajeto: {school.Estatisticas.TempoMedio:N0} minutos";
        SelectedBusStudents.Text = $"Dependentes de ônibus escolar: {school.Estatisticas.UsamOnibus:N0}";
    }

    private async void CloseDetailsButton_Click(object sender, RoutedEventArgs e)
    {
        SchoolDetailPanel.Visibility = Visibility.Collapsed;
        SchoolListPanel.Visibility = Visibility.Visible;
        SchoolListView.SelectedItem = null;
        await ClearSelectedSchoolOnMapAsync();
    }

    private async Task RenderSchoolsOnMapAsync()
    {
        if (MapView.CoreWebView2 is null || string.IsNullOrWhiteSpace(_configuration.AzureMapsClientId))
        {
            return;
        }

        var schoolsJson = JsonSerializer.Serialize(_schools, MapJsonOptions);
        await MapView.ExecuteScriptAsync($"window.renderSchools({schoolsJson});");
    }

    private async Task SetSelectedSchoolOnMapAsync(long schoolId)
    {
        if (MapView.CoreWebView2 is not null)
        {
            await MapView.ExecuteScriptAsync($"window.setSelectedSchool({schoolId});");
        }
    }

    private async Task ClearSelectedSchoolOnMapAsync()
    {
        if (MapView.CoreWebView2 is not null)
        {
            await MapView.ExecuteScriptAsync("window.clearSelection();");
        }
    }
}

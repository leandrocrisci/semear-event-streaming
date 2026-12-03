namespace FrontWinUI3.Models;

public sealed record DashboardResult(ResumoGlobal Kpis, IReadOnlyList<EscolaGeo> Escolas);

public sealed record ResumoGlobal(
    int TotalEscolas,
    int EscolasNoMapa,
    int TotalAlunos,
    int AlunosRurais,
    string PercentualRural,
    double? NotaMediaGeral,
    int EscolasAvaliadas);

public sealed record EscolaGeo(
    long Id,
    string Nome,
    string Tipo,
    double? Latitude,
    double? Longitude,
    string Cidade,
    string Estado,
    string EnderecoFormatado,
    EstatisticasEscola Estatisticas);

public sealed record EstatisticasEscola(
    int TotalAlunos,
    int AlunosRurais,
    int AlunosUrbanos,
    string PercentualRural,
    string DistanciaMedia,
    string DistanciaMaxima,
    double RaioMaximoMetros,
    int TempoMedio,
    int UsamOnibus,
    string NotaQualidadeMedia,
    double? NotaMedia);

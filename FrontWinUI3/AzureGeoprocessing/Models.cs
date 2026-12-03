namespace AzureGeoprocessing;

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

public sealed class ApiEscola
{
    public long Id { get; set; }
    public string? Nome { get; set; }
    public string? Tipo { get; set; }
}

public sealed class ApiAluno
{
    public string? Area { get; set; }
    public double? DistanciaEscola { get; set; }
    public string? TipoTransporte { get; set; }
    public int? TempoDeslocamentoMinutos { get; set; }
    public long? EscolaId { get; set; }
    public ApiReference? Escola { get; set; }
}

public sealed class ApiEndereco
{
    public string? Logradouro { get; set; }
    public string? Numero { get; set; }
    public string? Cidade { get; set; }
    public string? Estado { get; set; }
    public double? Latitude { get; set; }
    public double? Longitude { get; set; }
    public string? FormattedAddress { get; set; }
    public long? EscolaId { get; set; }
    public ApiReference? Escola { get; set; }
}

public sealed class ApiAvaliacao
{
    public int? Nota { get; set; }
    public ApiReference? Escola { get; set; }
}

public sealed class ApiReference
{
    public long Id { get; set; }
}

using AzureGeoprocessing;
using Xunit;

namespace FrontWinUI3.Tests;

public sealed class DashboardAggregatorTests
{
    [Fact]
    public void AggregatePreservesDashboardMetricsAndHandlesUnratedSchool()
    {
        var result = DashboardAggregator.Aggregate(
            [
                new ApiEscola { Id = 1, Nome = "Escola Central", Tipo = "Pública" },
                new ApiEscola { Id = 2, Nome = "Escola sem dados", Tipo = "Privada" }
            ],
            [
                new ApiAluno
                {
                    Area = "rural",
                    DistanciaEscola = 2.3,
                    TipoTransporte = "transporte_escolar",
                    TempoDeslocamentoMinutos = 11,
                    Escola = new ApiReference { Id = 1 }
                },
                new ApiAluno
                {
                    Area = "urbana",
                    DistanciaEscola = 4.7,
                    TipoTransporte = "proprio",
                    TempoDeslocamentoMinutos = 19,
                    EscolaId = 1
                }
            ],
            [
                new ApiEndereco
                {
                    Logradouro = "Rua das Flores",
                    Numero = "10",
                    Cidade = "São Paulo",
                    Estado = "SP",
                    Latitude = -23.55,
                    Longitude = -46.63,
                    EscolaId = 1
                }
            ],
            [
                new ApiAvaliacao { Nota = 4, Escola = new ApiReference { Id = 1 } },
                new ApiAvaliacao { Nota = 5, Escola = new ApiReference { Id = 1 } }
            ]);

        Assert.Equal(2, result.Kpis.TotalEscolas);
        Assert.Equal(1, result.Kpis.EscolasNoMapa);
        Assert.Equal(2, result.Kpis.TotalAlunos);
        Assert.Equal(1, result.Kpis.AlunosRurais);
        Assert.Equal("50.0", result.Kpis.PercentualRural);
        Assert.Equal(1, result.Kpis.EscolasAvaliadas);
        Assert.Equal(4.5, result.Kpis.NotaMediaGeral);

        var school = Assert.Single(result.Escolas, item => item.Id == 1);
        Assert.Equal("3.50", school.Estatisticas.DistanciaMedia);
        Assert.Equal("4.70", school.Estatisticas.DistanciaMaxima);
        Assert.Equal(4700, school.Estatisticas.RaioMaximoMetros);
        Assert.Equal(15, school.Estatisticas.TempoMedio);
        Assert.Equal(1, school.Estatisticas.UsamOnibus);
        Assert.Equal("4.5", school.Estatisticas.NotaQualidadeMedia);
        Assert.Equal("Rua das Flores, 10 - São Paulo/SP", school.EnderecoFormatado);

        var unratedSchool = Assert.Single(result.Escolas, item => item.Id == 2);
        Assert.Equal("Sem avaliação", unratedSchool.Estatisticas.NotaQualidadeMedia);
        Assert.Equal("0.00", unratedSchool.Estatisticas.DistanciaMedia);
        Assert.Null(unratedSchool.Latitude);
    }
}

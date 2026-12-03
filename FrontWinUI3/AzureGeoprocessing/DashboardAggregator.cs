using System.Globalization;

namespace AzureGeoprocessing;

public static class DashboardAggregator
{
    private const string SemAvaliacao = "Sem avaliação";
    private static readonly CultureInfo Invariant = CultureInfo.InvariantCulture;

    public static DashboardResult Aggregate(
        IReadOnlyList<ApiEscola> escolas,
        IReadOnlyList<ApiAluno> alunos,
        IReadOnlyList<ApiEndereco> enderecos,
        IReadOnlyList<ApiAvaliacao> avaliacoes)
    {
        var alunosPorEscola = alunos
            .Select(aluno => (Aluno: aluno, EscolaId: aluno.Escola?.Id ?? aluno.EscolaId))
            .Where(item => item.EscolaId.HasValue)
            .GroupBy(item => item.EscolaId!.Value)
            .ToDictionary(group => group.Key, group => group.Select(item => item.Aluno).ToArray());
        var notasPorEscola = avaliacoes
            .Where(avaliacao => avaliacao.Escola is not null)
            .GroupBy(avaliacao => avaliacao.Escola!.Id)
            .ToDictionary(group => group.Key, group => group.Select(item => item.Nota).ToArray());
        var enderecoPorEscola = new Dictionary<long, ApiEndereco>();
        foreach (var endereco in enderecos)
        {
            var escolaId = endereco.Escola?.Id ?? endereco.EscolaId;
            if (escolaId.HasValue)
            {
                enderecoPorEscola.TryAdd(escolaId.Value, endereco);
            }
        }

        var escolasAgregadas = escolas.Select(escola =>
        {
            enderecoPorEscola.TryGetValue(escola.Id, out var endereco);
            notasPorEscola.TryGetValue(escola.Id, out var notas);
            alunosPorEscola.TryGetValue(escola.Id, out var alunosDaEscola);
            var estatisticas = CalcularEstatisticas(alunosDaEscola ?? [], notas ?? []);
            var latitude = CoordenadaValida(endereco?.Latitude, -90, 90);
            var longitude = CoordenadaValida(endereco?.Longitude, -180, 180);

            return new EscolaGeo(
                escola.Id,
                escola.Nome ?? string.Empty,
                escola.Tipo ?? string.Empty,
                latitude,
                longitude,
                endereco?.Cidade ?? "Não informado",
                endereco?.Estado ?? "Não informado",
                FormatarEndereco(endereco),
                estatisticas);
        }).ToArray();

        var alunosTotal = escolasAgregadas.Sum(escola => escola.Estatisticas.TotalAlunos);
        var alunosRurais = escolasAgregadas.Sum(escola => escola.Estatisticas.AlunosRurais);
        var notasMedias = escolasAgregadas
            .Where(escola => escola.Estatisticas.NotaMedia.HasValue)
            .Select(escola => escola.Estatisticas.NotaMedia!.Value)
            .ToArray();

        return new DashboardResult(
            new ResumoGlobal(
                escolasAgregadas.Length,
                escolasAgregadas.Count(escola => escola.Latitude.HasValue && escola.Longitude.HasValue),
                alunosTotal,
                alunosRurais,
                Percentual(alunosRurais, alunosTotal),
                notasMedias.Length > 0 ? notasMedias.Average() : null,
                notasMedias.Length),
            escolasAgregadas);
    }

    private static EstatisticasEscola CalcularEstatisticas(
        IReadOnlyList<ApiAluno> alunos,
        IReadOnlyList<int?> notas)
    {
        var total = alunos.Count;
        var rurais = alunos.Count(aluno => string.Equals(aluno.Area, "rural", StringComparison.OrdinalIgnoreCase));
        var urbanos = alunos.Count(aluno => string.Equals(aluno.Area, "urbana", StringComparison.OrdinalIgnoreCase));
        var distancias = alunos.Select(aluno => aluno.DistanciaEscola ?? 0).ToArray();
        var somaDistancia = distancias.Sum();
        var distanciaMaxima = distancias.Length > 0 ? distancias.Max() : 0;
        var somaTempo = alunos.Sum(aluno => aluno.TempoDeslocamentoMinutos ?? 0);
        var notasValidas = notas.Where(nota => nota.HasValue).Select(nota => nota!.Value).ToArray();
        var notaMedia = notasValidas.Length > 0 ? notasValidas.Average() : (double?)null;

        return new EstatisticasEscola(
            total,
            rurais,
            urbanos,
            Percentual(rurais, total),
            (total > 0 ? somaDistancia / total : 0).ToString("F2", Invariant),
            distanciaMaxima.ToString("F2", Invariant),
            distanciaMaxima * 1000,
            total > 0 ? (int)Math.Floor((double)somaTempo / total + 0.5) : 0,
            alunos.Count(aluno => string.Equals(aluno.TipoTransporte, "transporte_escolar", StringComparison.Ordinal)),
            notaMedia?.ToString("F1", Invariant) ?? SemAvaliacao,
            notaMedia);
    }

    private static string Percentual(int parte, int total) =>
        (total > 0 ? (double)parte / total * 100 : 0).ToString("F1", Invariant);

    private static double? CoordenadaValida(double? value, double minimum, double maximum) =>
        value.HasValue && value.Value >= minimum && value.Value <= maximum ? value : null;

    private static string FormatarEndereco(ApiEndereco? endereco)
    {
        if (endereco is null)
        {
            return "Endereço não cadastrado";
        }

        if (!string.IsNullOrWhiteSpace(endereco.FormattedAddress))
        {
            return endereco.FormattedAddress;
        }

        var rua = string.Join(", ", new[] { endereco.Logradouro, endereco.Numero }
            .Where(value => !string.IsNullOrWhiteSpace(value)));
        var cidade = string.Join("/", new[] { endereco.Cidade, endereco.Estado }
            .Where(value => !string.IsNullOrWhiteSpace(value)));
        var formatted = string.Join(" - ", new[] { rua, cidade }
            .Where(value => !string.IsNullOrWhiteSpace(value)));
        return string.IsNullOrWhiteSpace(formatted) ? "Endereço não cadastrado" : formatted;
    }
}

package semear.event.streaming.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;

public record AvaliacaoQualidadeRequest(
    @NotNull(message = "Nota é obrigatória")
    @Min(value = 1, message = "Nota mínima é 1")
    @Max(value = 5, message = "Nota máxima é 5")
    Integer nota,

    String comentario,
    LocalDate dataAvaliacao,
    @Min(1) @Max(5) Integer inclusaoAcessibilidade,
    @Min(1) @Max(5) Integer segurancaBemEstar,
    @Min(1) @Max(5) Integer infraestruturaRecursos,
    @Min(1) @Max(5) Integer ensinoAprendizagem,
    @Min(1) @Max(5) Integer participacaoGestao
) {}

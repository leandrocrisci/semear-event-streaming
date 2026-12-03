package semear.event.streaming.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import semear.event.streaming.model.AvaliacaoStatus;

public record AvaliacaoDecisaoRequest(
        @NotNull(message = "Informe se a avaliação será aprovada ou devolvida")
        AvaliacaoStatus status,
        @NotBlank(message = "A justificativa da decisão é obrigatória")
        @Size(max = 1000, message = "A justificativa deve ter até 1000 caracteres")
        String justificativa
) {}

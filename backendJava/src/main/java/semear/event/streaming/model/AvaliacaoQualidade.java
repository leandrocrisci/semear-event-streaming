package semear.event.streaming.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.persistence.*;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.Objects;

@Entity
@Table(name = "avaliacoesqualidade")
public class AvaliacaoQualidade {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotNull(message = "Nota é obrigatória")
    @Min(value = 1, message = "Nota mínima é 1")
    @Max(value = 5, message = "Nota máxima é 5")
    @Column(nullable = false)
    private Integer nota;

    @Column(length = 500)
    private String comentario;

    @Column
    private LocalDate dataAvaliacao;

    @ManyToOne
    @JoinColumn(name = "escola_id", nullable = false) // <-- Altere de escolaid para escola_id
    @JsonIgnoreProperties({"hibernateLazyInitializer", "handler"})
    private Escola escola;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private AvaliacaoStatus status = AvaliacaoStatus.PENDENTE;

    @Column(name = "criado_por_professor_id")
    private Long criadoPorProfessorId;

    @Column(name = "decidido_por_professor_id")
    private Long decididoPorProfessorId;

    @Size(max = 1000)
    @Column(name = "justificativa_decisao", length = 1000)
    private String justificativaDecisao;

    @Column(name = "data_decisao")
    private OffsetDateTime dataDecisao;

    @Min(1) @Max(5) @Column(name = "inclusao_acessibilidade")
    private Integer inclusaoAcessibilidade;
    @Min(1) @Max(5) @Column(name = "seguranca_bem_estar")
    private Integer segurancaBemEstar;
    @Min(1) @Max(5) @Column(name = "infraestrutura_recursos")
    private Integer infraestruturaRecursos;
    @Min(1) @Max(5) @Column(name = "ensino_aprendizagem")
    private Integer ensinoAprendizagem;
    @Min(1) @Max(5) @Column(name = "participacao_gestao")
    private Integer participacaoGestao;

    public AvaliacaoQualidade() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Integer getNota() { return nota; }
    public void setNota(Integer nota) { this.nota = nota; }

    public String getComentario() { return comentario; }
    public void setComentario(String comentario) { this.comentario = comentario; }

    public LocalDate getDataAvaliacao() { return dataAvaliacao; }
    public void setDataAvaliacao(LocalDate dataAvaliacao) { this.dataAvaliacao = dataAvaliacao; }

    public Escola getEscola() { return escola; }
    public void setEscola(Escola escola) { this.escola = escola; }

    public AvaliacaoStatus getStatus() { return status; }
    public void setStatus(AvaliacaoStatus status) { this.status = status; }
    public Long getCriadoPorProfessorId() { return criadoPorProfessorId; }
    public void setCriadoPorProfessorId(Long criadoPorProfessorId) { this.criadoPorProfessorId = criadoPorProfessorId; }
    public Long getDecididoPorProfessorId() { return decididoPorProfessorId; }
    public void setDecididoPorProfessorId(Long decididoPorProfessorId) { this.decididoPorProfessorId = decididoPorProfessorId; }
    public String getJustificativaDecisao() { return justificativaDecisao; }
    public void setJustificativaDecisao(String justificativaDecisao) { this.justificativaDecisao = justificativaDecisao; }
    public OffsetDateTime getDataDecisao() { return dataDecisao; }
    public void setDataDecisao(OffsetDateTime dataDecisao) { this.dataDecisao = dataDecisao; }
    public Integer getInclusaoAcessibilidade() { return inclusaoAcessibilidade; }
    public void setInclusaoAcessibilidade(Integer value) { this.inclusaoAcessibilidade = value; }
    public Integer getSegurancaBemEstar() { return segurancaBemEstar; }
    public void setSegurancaBemEstar(Integer value) { this.segurancaBemEstar = value; }
    public Integer getInfraestruturaRecursos() { return infraestruturaRecursos; }
    public void setInfraestruturaRecursos(Integer value) { this.infraestruturaRecursos = value; }
    public Integer getEnsinoAprendizagem() { return ensinoAprendizagem; }
    public void setEnsinoAprendizagem(Integer value) { this.ensinoAprendizagem = value; }
    public Integer getParticipacaoGestao() { return participacaoGestao; }
    public void setParticipacaoGestao(Integer value) { this.participacaoGestao = value; }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof AvaliacaoQualidade a)) return false;
        return Objects.equals(id, a.id);
    }

    @Override
    public int hashCode() { return Objects.hash(id); }
}

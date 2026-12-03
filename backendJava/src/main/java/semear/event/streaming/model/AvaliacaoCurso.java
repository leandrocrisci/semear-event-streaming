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
@Table(name = "avaliacoescursos")
public class AvaliacaoCurso {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotNull(message = "Nota é obrigatória")
    @Min(value = 0, message = "Nota mínima é 0")
    @Max(value = 10, message = "Nota máxima é 10")
    @Column(nullable = false)
    private Double nota;

    @Column(length = 500)
    private String observacao;

    @Column(name = "data_avaliacao")
    private LocalDate dataAvaliacao;

    @ManyToOne
    @JoinColumn(name = "curso_id", nullable = false)
    @JsonIgnoreProperties({"hibernateLazyInitializer", "handler"})
    private Curso curso;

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

    @jakarta.validation.constraints.DecimalMin("0.0") @jakarta.validation.constraints.DecimalMax("10.0")
    @Column(name = "relevancia_conteudo")
    private Double relevanciaConteudo;
    @jakarta.validation.constraints.DecimalMin("0.0") @jakarta.validation.constraints.DecimalMax("10.0")
    @Column(name = "didatica_apoio_docente")
    private Double didaticaApoioDocente;
    @jakarta.validation.constraints.DecimalMin("0.0") @jakarta.validation.constraints.DecimalMax("10.0")
    @Column(name = "materiais_acessibilidade")
    private Double materiaisAcessibilidade;
    @jakarta.validation.constraints.DecimalMin("0.0") @jakarta.validation.constraints.DecimalMax("10.0")
    @Column(name = "avaliacao_feedback")
    private Double avaliacaoFeedback;
    @jakarta.validation.constraints.DecimalMin("0.0") @jakarta.validation.constraints.DecimalMax("10.0")
    @Column(name = "aplicacao_pratica")
    private Double aplicacaoPratica;

    public AvaliacaoCurso() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Double getNota() { return nota; }
    public void setNota(Double nota) { this.nota = nota; }

    public String getObservacao() { return observacao; }
    public void setObservacao(String observacao) { this.observacao = observacao; }

    public LocalDate getDataAvaliacao() { return dataAvaliacao; }
    public void setDataAvaliacao(LocalDate dataAvaliacao) { this.dataAvaliacao = dataAvaliacao; }

    public Curso getCurso() { return curso; }
    public void setCurso(Curso curso) { this.curso = curso; }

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
    public Double getRelevanciaConteudo() { return relevanciaConteudo; }
    public void setRelevanciaConteudo(Double value) { this.relevanciaConteudo = value; }
    public Double getDidaticaApoioDocente() { return didaticaApoioDocente; }
    public void setDidaticaApoioDocente(Double value) { this.didaticaApoioDocente = value; }
    public Double getMateriaisAcessibilidade() { return materiaisAcessibilidade; }
    public void setMateriaisAcessibilidade(Double value) { this.materiaisAcessibilidade = value; }
    public Double getAvaliacaoFeedback() { return avaliacaoFeedback; }
    public void setAvaliacaoFeedback(Double value) { this.avaliacaoFeedback = value; }
    public Double getAplicacaoPratica() { return aplicacaoPratica; }
    public void setAplicacaoPratica(Double value) { this.aplicacaoPratica = value; }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof AvaliacaoCurso a)) return false;
        return Objects.equals(id, a.id);
    }

    @Override
    public int hashCode() { return Objects.hash(id); }
}

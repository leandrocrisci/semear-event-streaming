package semear.event.streaming.model;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.time.LocalDateTime;

@JsonIgnoreProperties({"hibernateLazyInitializer", "handler"})
@Entity
@Table(name = "crm_interacoes")
public class CrmInteracao {

    public enum Tipo {
        ligacao, email, reuniao, visita, mensagem, outro
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotNull
    @ManyToOne
    @JoinColumn(name = "escola_id", nullable = false)
    @JsonIgnoreProperties({"hibernateLazyInitializer", "handler"})
    private Escola escola;

    @ManyToOne
    @JoinColumn(name = "curso_id")
    @JsonIgnoreProperties({"hibernateLazyInitializer", "handler"})
    private Curso curso;

    @ManyToOne
    @JoinColumn(name = "responsavel_professor_id")
    @JsonIgnoreProperties({"hibernateLazyInitializer", "handler", "senhaHash", "senha"})
    private Professor responsavel;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Tipo tipo;

    @NotBlank
    @Size(max = 160)
    @Column(nullable = false, length = 160)
    private String assunto;

    @Size(max = 2000)
    @Column(length = 2000)
    private String descricao;

    @NotNull
    @Column(name = "data_interacao", nullable = false)
    private LocalDateTime dataInteracao = LocalDateTime.now();

    @Column(name = "proximo_contato")
    private LocalDate proximoContato;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Escola getEscola() { return escola; }
    public void setEscola(Escola escola) { this.escola = escola; }
    public Curso getCurso() { return curso; }
    public void setCurso(Curso curso) { this.curso = curso; }
    public Professor getResponsavel() { return responsavel; }
    public void setResponsavel(Professor responsavel) { this.responsavel = responsavel; }
    public Tipo getTipo() { return tipo; }
    public void setTipo(Tipo tipo) { this.tipo = tipo; }
    public String getAssunto() { return assunto; }
    public void setAssunto(String assunto) { this.assunto = assunto; }
    public String getDescricao() { return descricao; }
    public void setDescricao(String descricao) { this.descricao = descricao; }
    public LocalDateTime getDataInteracao() { return dataInteracao; }
    public void setDataInteracao(LocalDateTime dataInteracao) { this.dataInteracao = dataInteracao; }
    public LocalDate getProximoContato() { return proximoContato; }
    public void setProximoContato(LocalDate proximoContato) { this.proximoContato = proximoContato; }
}

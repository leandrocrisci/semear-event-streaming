package semear.event.streaming.model;

import jakarta.persistence.*;

import java.time.LocalDateTime;

/**
 * Schema gerado a partir de um endpoint (ex.: /api/professores) e o seu estado no Schema Registry.
 * Tabela: schemas_importados (se o ddl-auto não criar sozinho, use o SQL do arquivo schemas_importados.sql).
 */
@Entity
@Table(name = "schemas_importados", uniqueConstraints = @UniqueConstraint(columnNames = "nome"))
public class SchemaImportado {

    public enum Status {
        IMPORTADO,   // gerado a partir do endpoint, ainda não enviado ao Schema Registry
        REGISTRADO,  // enviado ao Schema Registry
        ALTERADO,    // editado depois de registrado: falta registrar a nova versão
        ERRO         // a última tentativa de registro falhou
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Nome do módulo, ex.: professores. */
    @Column(nullable = false, length = 100)
    private String nome;

    @Column(nullable = false, length = 500)
    private String endpoint;

    /** Convenção: tópico-value. */
    @Column(nullable = false, length = 200)
    private String subject;

    @Column(nullable = false, length = 200)
    private String topico;

    @Column(name = "schema_tipo", nullable = false, length = 20)
    private String schemaTipo = "AVRO";

    @Column(name = "schema_avro", nullable = false, columnDefinition = "text")
    private String schemaAvro;

    /** Até 3 itens do JSON lido, para estudar e validar contratos. */
    @Column(name = "json_amostra", columnDefinition = "text")
    private String jsonAmostra;

    /** Suposições feitas ao gerar o schema (campos nulos, tipos mistos...). */
    @Column(columnDefinition = "text")
    private String avisos;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Status status = Status.IMPORTADO;

    @Column(name = "id_registry")
    private Integer idRegistry;

    @Column(name = "versao_registry")
    private Integer versaoRegistry;

    @Column(length = 1000)
    private String mensagem;

    @Column(name = "criado_em", nullable = false, updatable = false)
    private LocalDateTime criadoEm;

    @Column(name = "atualizado_em", nullable = false)
    private LocalDateTime atualizadoEm;

    @Column(name = "registrado_em")
    private LocalDateTime registradoEm;

    @PrePersist
    void aoCriar() {
        criadoEm = LocalDateTime.now();
        atualizadoEm = criadoEm;
    }

    @PreUpdate
    void aoAtualizar() {
        atualizadoEm = LocalDateTime.now();
    }

    public SchemaImportado() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getNome() { return nome; }
    public void setNome(String nome) { this.nome = nome; }

    public String getEndpoint() { return endpoint; }
    public void setEndpoint(String endpoint) { this.endpoint = endpoint; }

    public String getSubject() { return subject; }
    public void setSubject(String subject) { this.subject = subject; }

    public String getTopico() { return topico; }
    public void setTopico(String topico) { this.topico = topico; }

    public String getSchemaTipo() { return schemaTipo; }
    public void setSchemaTipo(String schemaTipo) { this.schemaTipo = schemaTipo; }

    public String getSchemaAvro() { return schemaAvro; }
    public void setSchemaAvro(String schemaAvro) { this.schemaAvro = schemaAvro; }

    public String getJsonAmostra() { return jsonAmostra; }
    public void setJsonAmostra(String jsonAmostra) { this.jsonAmostra = jsonAmostra; }

    public String getAvisos() { return avisos; }
    public void setAvisos(String avisos) { this.avisos = avisos; }

    public Status getStatus() { return status; }
    public void setStatus(Status status) { this.status = status; }

    public Integer getIdRegistry() { return idRegistry; }
    public void setIdRegistry(Integer idRegistry) { this.idRegistry = idRegistry; }

    public Integer getVersaoRegistry() { return versaoRegistry; }
    public void setVersaoRegistry(Integer versaoRegistry) { this.versaoRegistry = versaoRegistry; }

    public String getMensagem() { return mensagem; }
    public void setMensagem(String mensagem) { this.mensagem = mensagem; }

    public LocalDateTime getCriadoEm() { return criadoEm; }
    public LocalDateTime getAtualizadoEm() { return atualizadoEm; }

    public LocalDateTime getRegistradoEm() { return registradoEm; }
    public void setRegistradoEm(LocalDateTime registradoEm) { this.registradoEm = registradoEm; }
}

package semear.event.streaming.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import semear.event.streaming.model.SchemaImportado;
import semear.event.streaming.model.SchemaImportado.Status;
import semear.event.streaming.repository.SchemaImportadoRepository;
import semear.event.streaming.util.AvroUtil;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Importa o JSON de um endpoint, gera o schema Avro, deixa o aluno revisar/alterar/excluir
 * e só então registra no Schema Registry. Também apoia o estudo de contratos.
 *
 * application.properties (opcional):
 *   schemaregistry.url=http://localhost:8081
 *   schemas.importacao.hosts-permitidos=localhost,127.0.0.1,host.docker.internal
 */
@Service
public class SchemaImportadoService {

    private static final String NAMESPACE = "semear.event.streaming.avro";
    private static final int LIMITE_CARACTERES = 5_000_000;

    public record Contrato(String nomeRecord, String namespace, List<AvroUtil.Campo> campos) {}

    public record RegistryTeste(boolean testado, Boolean compativel, String mensagem) {}

    public record Simulacao(AvroUtil.Veredito backward, AvroUtil.Veredito forward, AvroUtil.Veredito full,
                            List<String> mudancas, RegistryTeste registry) {}

    private final SchemaImportadoRepository repository;
    private final SchemaRegistryHttp registry;
    private final List<String> hostsPermitidos;
    private final ObjectMapper mapper = new ObjectMapper();
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

    public SchemaImportadoService(SchemaImportadoRepository repository,
                                  SchemaRegistryHttp registry,
                                  @Value("${schemas.importacao.hosts-permitidos:localhost,127.0.0.1,host.docker.internal}")
                                  List<String> hostsPermitidos) {
        this.repository = repository;
        this.registry = registry;
        this.hostsPermitidos = hostsPermitidos;
    }

    /* ------------------------------ consultar ------------------------------ */

    public List<SchemaImportado> listar() {
        return repository.findAll(Sort.by("nome"));
    }

    public SchemaImportado buscar(Long id) {
        return repository.findById(id).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Schema importado não encontrado: " + id));
    }

    /* ------------------------------- importar ------------------------------ */

    public SchemaImportado importar(String nome, String endpoint, String subject, String topico, String nomeRecord) {
        String modulo = texto(nome).toLowerCase();
        if (!modulo.matches("[a-z0-9_-]{2,100}")) {
            throw bad("Nome do módulo: use de 2 a 100 letras minúsculas, números, - ou _.");
        }
        URI uri = validarEndpoint(endpoint);
        JsonNode raiz = lerJson(baixar(uri));

        AvroUtil.Geracao geracao;
        try {
            geracao = AvroUtil.gerar(vazio(nomeRecord) ? AvroUtil.nomeDoRecord(modulo) : nomeRecord.trim(), NAMESPACE, raiz);
        } catch (IllegalArgumentException e) {
            throw bad(e.getMessage());
        }
        String schemaTexto = escrever(geracao.schema());

        SchemaImportado s = repository.findByNome(modulo).orElse(null);
        boolean novo = s == null;
        if (novo) {
            s = new SchemaImportado();
            s.setNome(modulo);
            s.setSubject(vazio(subject) ? modulo + "-value" : subject.trim());
            s.setTopico(vazio(topico) ? modulo : topico.trim());
        } else {
            if (!vazio(subject)) trocarSubject(s, subject.trim());
            if (!vazio(topico)) s.setTopico(topico.trim());
        }
        garantirSubjectLivre(s.getSubject(), s.getId());

        s.setEndpoint(uri.toString());
        s.setStatus(statusAposMudanca(s, schemaTexto, novo));
        s.setSchemaAvro(schemaTexto);
        s.setJsonAmostra(amostra(raiz));
        s.setAvisos(geracao.avisos().isEmpty() ? null : String.join("\n", geracao.avisos()));
        s.setMensagem(novo ? "Schema gerado a partir do endpoint." : "Schema gerado de novo a partir do endpoint.");
        return repository.save(s);
    }

    /* ------------------------------- alterar ------------------------------- */

    public SchemaImportado atualizar(Long id, String subject, String topico, String schemaAvro) {
        SchemaImportado s = buscar(id);
        String schemaTexto = escrever(parseSchema(schemaAvro));
        if (!vazio(subject)) trocarSubject(s, subject.trim());
        if (!vazio(topico)) s.setTopico(topico.trim());
        garantirSubjectLivre(s.getSubject(), id);
        s.setStatus(statusAposMudanca(s, schemaTexto, false));
        s.setSchemaAvro(schemaTexto);
        s.setMensagem("Schema alterado. Registre para criar a nova versão no Schema Registry.");
        return repository.save(s);
    }

    /* ------------------------------- registrar ----------------------------- */

    // Sem @Transactional de propósito: se o Schema Registry falhar, a mensagem de erro precisa ser gravada.
    public SchemaImportado registrar(Long id) {
        SchemaImportado s = buscar(id);
        try {
            SchemaRegistryHttp.Registrado r = registry.registrar(s.getSubject(), s.getSchemaTipo(), s.getSchemaAvro());
            s.setIdRegistry(r.id());
            s.setVersaoRegistry(r.versao());
            s.setStatus(Status.REGISTRADO);
            s.setRegistradoEm(LocalDateTime.now());
            s.setMensagem("Registrado no Schema Registry (id " + r.id() + ", versão " + r.versao() + ").");
            return repository.save(s);
        } catch (SchemaRegistryHttp.RegistryException e) {
            s.setMensagem(limitar(e.getMessage(), 1000));
            if (s.getStatus() == Status.IMPORTADO) s.setStatus(Status.ERRO);
            repository.save(s);
            HttpStatus status = switch (e.status()) {
                case 409 -> HttpStatus.CONFLICT;
                case 422 -> HttpStatus.UNPROCESSABLE_ENTITY;
                default -> HttpStatus.BAD_GATEWAY;
            };
            throw new ResponseStatusException(status, e.getMessage());
        }
    }

    /* -------------------------------- excluir ------------------------------ */

    public void excluir(Long id, boolean removerDoRegistry) {
        SchemaImportado s = buscar(id);
        if (removerDoRegistry && s.getIdRegistry() != null) {
            try {
                registry.excluirSubject(s.getSubject());
            } catch (SchemaRegistryHttp.RegistryException e) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, e.getMessage());
            }
        }
        repository.delete(s);
    }

    /* ------------------------------- contratos ----------------------------- */

    public Contrato contrato(Long id) {
        JsonNode schema = parseSchema(buscar(id).getSchemaAvro());
        return new Contrato(
                schema.path("name").asText(),
                schema.hasNonNull("namespace") ? schema.get("namespace").asText() : null,
                AvroUtil.campos(schema));
    }

    public AvroUtil.Validacao validar(Long id, String payload) {
        JsonNode schema = parseSchema(buscar(id).getSchemaAvro());
        if (vazio(payload)) throw bad("Informe o JSON a validar.");
        JsonNode dados;
        try {
            dados = mapper.readTree(payload);
        } catch (JsonProcessingException e) {
            throw bad("O texto informado não é um JSON válido: " + e.getOriginalMessage());
        }
        return AvroUtil.validar(dados, schema);
    }

    public Simulacao simular(Long id, String novoSchema) {
        SchemaImportado s = buscar(id);
        JsonNode antigo = parseSchema(s.getSchemaAvro());
        JsonNode novo = parseSchema(novoSchema);

        AvroUtil.Comparacao c;
        try {
            c = AvroUtil.comparar(antigo, novo);
        } catch (IllegalArgumentException e) {
            throw bad(e.getMessage());
        }

        RegistryTeste rt;
        if (s.getIdRegistry() == null) {
            rt = new RegistryTeste(false, null, "Ainda não registrado: o Schema Registry só testa contra um subject que já existe.");
        } else {
            try {
                SchemaRegistryHttp.Teste t = registry.testarCompat(s.getSubject(), s.getSchemaTipo(), escrever(novo));
                rt = t.subjectExiste()
                        ? new RegistryTeste(true, t.compativel(), t.mensagem())
                        : new RegistryTeste(false, null, t.mensagem());
            } catch (SchemaRegistryHttp.RegistryException e) {
                rt = new RegistryTeste(false, null, e.getMessage());
            }
        }
        return new Simulacao(c.backward(), c.forward(), c.full(), c.mudancas(), rt);
    }

    /* -------------------------------- apoio -------------------------------- */

    private Status statusAposMudanca(SchemaImportado s, String novoSchema, boolean novo) {
        if (novo) return Status.IMPORTADO;
        if (novoSchema.equals(s.getSchemaAvro())) return s.getStatus();
        return (s.getStatus() == Status.REGISTRADO || s.getStatus() == Status.ALTERADO)
                ? Status.ALTERADO : Status.IMPORTADO;
    }

    /** Trocar o subject de um schema já registrado o desliga do registro anterior. */
    private void trocarSubject(SchemaImportado s, String novoSubject) {
        if (novoSubject.equals(s.getSubject())) return;
        s.setSubject(novoSubject);
        s.setIdRegistry(null);
        s.setVersaoRegistry(null);
        s.setRegistradoEm(null);
        s.setStatus(Status.IMPORTADO);
    }

    private void garantirSubjectLivre(String subject, Long id) {
        if (repository.existsBySubjectAndIdNot(subject, id == null ? -1L : id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Já existe outro módulo usando o subject '" + subject + "'.");
        }
    }

    private URI validarEndpoint(String endpoint) {
        if (vazio(endpoint)) throw bad("Informe o endpoint.");
        URI uri;
        try {
            uri = URI.create(endpoint.trim());
        } catch (IllegalArgumentException e) {
            throw bad("Endpoint inválido.");
        }
        String esquema = uri.getScheme();
        if (esquema == null || !(esquema.equalsIgnoreCase("http") || esquema.equalsIgnoreCase("https"))) {
            throw bad("Use um endpoint que comece com http:// ou https://.");
        }
        String host = uri.getHost();
        if (host == null || hostsPermitidos.stream().noneMatch(h -> h.trim().equalsIgnoreCase(host))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Host '" + host + "' não permitido. Inclua-o em schemas.importacao.hosts-permitidos.");
        }
        return uri;
    }

    private String baixar(URI uri) {
        HttpRequest req = HttpRequest.newBuilder(uri)
                .timeout(Duration.ofSeconds(10))
                .header("Accept", "application/json")
                .GET()
                .build();
        try {
            HttpResponse<String> r = http.send(req, HttpResponse.BodyHandlers.ofString());
            if (r.statusCode() != 200) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "O endpoint respondeu HTTP " + r.statusCode() + ".");
            }
            if (r.body().length() > LIMITE_CARACTERES) throw bad("JSON grande demais (limite de 5 milhões de caracteres).");
            return r.body();
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Não consegui ler o endpoint: " + e.getMessage());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Leitura do endpoint interrompida.");
        }
    }

    private JsonNode lerJson(String texto) {
        try {
            JsonNode n = mapper.readTree(texto);
            if (n == null || n.isMissingNode() || n.isNull()) throw bad("O endpoint devolveu um corpo vazio.");
            return n;
        } catch (JsonProcessingException e) {
            throw bad("O endpoint não devolveu um JSON válido.");
        }
    }

    private JsonNode parseSchema(String texto) {
        if (vazio(texto)) throw bad("O schema está vazio.");
        try {
            JsonNode n = mapper.readTree(texto);
            if (!n.isObject() || !"record".equals(n.path("type").asText())) {
                throw bad("O schema Avro precisa ser um record: {\"type\":\"record\",\"name\":...,\"fields\":[...]}.");
            }
            return n;
        } catch (JsonProcessingException e) {
            throw bad("Schema inválido (não é um JSON): " + e.getOriginalMessage());
        }
    }

    private String amostra(JsonNode raiz) {
        JsonNode amostra = raiz;
        if (raiz.isArray()) {
            ArrayNode tres = mapper.createArrayNode();
            for (int i = 0; i < Math.min(3, raiz.size()); i++) tres.add(raiz.get(i));
            amostra = tres;
        }
        return escrever(amostra);
    }

    private String escrever(JsonNode node) {
        try {
            return mapper.writerWithDefaultPrettyPrinter().writeValueAsString(node);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Falha ao escrever o JSON.", e);
        }
    }

    private static ResponseStatusException bad(String mensagem) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, mensagem);
    }

    private static boolean vazio(String s) { return s == null || s.isBlank(); }

    private static String texto(String s) { return s == null ? "" : s.trim(); }

    private static String limitar(String s, int max) {
        return s != null && s.length() > max ? s.substring(0, max - 3) + "..." : s;
    }
}

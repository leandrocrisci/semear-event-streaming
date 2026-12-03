package semear.event.streaming.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;

/**
 * Cliente mínimo da API REST do Schema Registry, usando só o HttpClient do JDK.
 * (O nome evita colidir com io.confluent...SchemaRegistryClient, caso você use essa biblioteca.)
 *
 * application.properties:  schemaregistry.url=http://localhost:8081
 * Se o backend rodar dentro do Docker, use http://schema-registry:8081.
 */
@Component
public class SchemaRegistryHttp {

    private static final String CONTENT_TYPE = "application/vnd.schemaregistry.v1+json";

    public record Registrado(int id, int versao) {}

    public record Teste(boolean subjectExiste, boolean compativel, String mensagem) {}

    public static class RegistryException extends RuntimeException {
        private final int status;

        public RegistryException(int status, String mensagem) {
            super(mensagem);
            this.status = status;
        }

        public int status() { return status; }
    }

    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    private final ObjectMapper mapper = new ObjectMapper();
    private final String url;

    public SchemaRegistryHttp(@Value("${schemaregistry.url:http://localhost:8081}") String url) {
        this.url = url.replaceAll("/+$", "");
    }

    /** Registra o schema e devolve id e versão. Se o mesmo schema já existir, devolve os de sempre. */
    public Registrado registrar(String subject, String tipo, String schema) {
        String corpo = corpoSchema(tipo, schema);
        JsonNode criado = enviar("POST", "/subjects/" + enc(subject) + "/versions", corpo);
        // POST /subjects/{subject} procura exatamente este schema e devolve a versão dele.
        JsonNode achado = enviar("POST", "/subjects/" + enc(subject), corpo);
        return new Registrado(criado.path("id").asInt(), achado.path("version").asInt());
    }

    /** Testa o schema contra a última versão registrada (usa o nível de compatibilidade do subject). */
    public Teste testarCompat(String subject, String tipo, String schema) {
        try {
            JsonNode r = enviar("POST",
                    "/compatibility/subjects/" + enc(subject) + "/versions/latest?verbose=true",
                    corpoSchema(tipo, schema));
            boolean ok = r.path("is_compatible").asBoolean(false);
            if (ok) return new Teste(true, true, "Compatível com a última versão registrada.");
            StringBuilder detalhes = new StringBuilder();
            r.path("messages").forEach(m -> detalhes.append(m.asText()).append(' '));
            return new Teste(true, false, ("Incompatível com a última versão registrada. " + detalhes).trim());
        } catch (RegistryException e) {
            if (e.status() == 404) return new Teste(false, false, "O subject ainda não existe no Schema Registry.");
            throw e;
        }
    }

    /** Soft delete seguido de hard delete (ambiente de estudo). */
    public void excluirSubject(String subject) {
        String s = enc(subject);
        try { enviar("DELETE", "/subjects/" + s, null); }
        catch (RegistryException e) { if (e.status() != 404) throw e; }
        try { enviar("DELETE", "/subjects/" + s + "?permanent=true", null); }
        catch (RegistryException e) { if (e.status() != 404) throw e; }
    }

    private String corpoSchema(String tipo, String schema) {
        ObjectNode n = mapper.createObjectNode();
        n.put("schemaType", tipo);
        n.put("schema", schema);
        return n.toString();
    }

    private static String enc(String texto) {
        return URLEncoder.encode(texto, StandardCharsets.UTF_8).replace("+", "%20");
    }

    private JsonNode enviar(String metodo, String caminho, String corpo) {
        HttpRequest req = HttpRequest.newBuilder(URI.create(url + caminho))
                .timeout(Duration.ofSeconds(10))
                .header("Content-Type", CONTENT_TYPE)
                .method(metodo, corpo == null
                        ? HttpRequest.BodyPublishers.noBody()
                        : HttpRequest.BodyPublishers.ofString(corpo))
                .build();
        HttpResponse<String> resp;
        try {
            resp = http.send(req, HttpResponse.BodyHandlers.ofString());
        } catch (IOException e) {
            throw new RegistryException(0, "Não consegui falar com o Schema Registry em " + url + ": " + e.getMessage());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new RegistryException(0, "Chamada ao Schema Registry interrompida.");
        }
        JsonNode json;
        try {
            json = mapper.readTree(resp.body() == null ? "" : resp.body());
        } catch (IOException e) {
            json = mapper.createObjectNode();
        }
        if (resp.statusCode() >= 400) {
            String msg = json.path("message").asText("sem detalhe");
            throw new RegistryException(resp.statusCode(), "Schema Registry respondeu " + resp.statusCode() + ": " + msg);
        }
        return json;
    }
}

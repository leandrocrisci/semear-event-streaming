package semear.event.streaming.lab;

import io.confluent.kafka.schemaregistry.avro.AvroSchema;
import io.confluent.kafka.schemaregistry.client.CachedSchemaRegistryClient;
import io.confluent.kafka.schemaregistry.client.SchemaMetadata;
import io.confluent.kafka.schemaregistry.client.SchemaRegistryClient;
import io.confluent.kafka.schemaregistry.client.rest.exceptions.RestClientException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import java.util.LinkedHashMap;
import java.util.Map;

@Component
public class SchemaRegistryLab {

    private static final Logger LOGGER = LoggerFactory.getLogger(SchemaRegistryLab.class);

    private final SchemaRegistryClient client;
    private final ModuloRegistry modulos;
    private final boolean registrarAoIniciar;

    public SchemaRegistryLab(
            @Value("${app.lab.schema-registry-url}") String url,
            @Value("${app.lab.schema-registry-registrar-ao-iniciar:false}") boolean registrarAoIniciar,
            ModuloRegistry modulos) {
        this.client = new CachedSchemaRegistryClient(url, 100);
        this.registrarAoIniciar = registrarAoIniciar;
        this.modulos = modulos;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void aoIniciar() {
        if (registrarAoIniciar) {
            modulos.todos().forEach(this::registrar);
        }
    }

    public Map<String, Object> info(Modulo modulo) {
        Map<String, Object> resultado = new LinkedHashMap<>();
        try {
            SchemaMetadata metadata = client.getLatestSchemaMetadata(modulo.subject());
            boolean igual = new AvroSchema(metadata.getSchema()).canonicalString()
                    .equals(new AvroSchema(modulo.schema()).canonicalString());
            resultado.put("registrado", true);
            resultado.put("id", metadata.getId());
            resultado.put("versao", metadata.getVersion());
            resultado.put("atualizado", igual);
            if (!igual) {
                resultado.put("erro", "O schema do código difere da última versão registrada. "
                        + "Registre a nova versão na página Schema Registry.");
            }
        } catch (RestClientException ex) {
            resultado.put("registrado", false);
            if (ex.getStatus() == 404) {
                resultado.put("pendente", true);
                resultado.put("erro", "Schema ainda não homologado: registre-o na página Schema Registry.");
            } else {
                resultado.put("erro", ex.getMessage());
            }
        } catch (Exception ex) {
            LOGGER.warn("Schema Registry: falha em {}: {}", modulo.subject(), ex.getMessage());
            resultado.put("registrado", false);
            resultado.put("erro", ex.getMessage() != null ? ex.getMessage() : ex.getClass().getSimpleName());
        }
        return resultado;
    }

    public Map<String, Object> registrar(Modulo modulo) {
        try {
            client.register(modulo.subject(), new AvroSchema(modulo.schema()));
        } catch (Exception ex) {
            LOGGER.warn("Schema Registry: falha ao registrar {}: {}", modulo.subject(), ex.getMessage());
            Map<String, Object> resultado = new LinkedHashMap<>();
            resultado.put("registrado", false);
            resultado.put("erro", ex.getMessage() != null ? ex.getMessage() : ex.getClass().getSimpleName());
            return resultado;
        }
        return info(modulo);
    }
}

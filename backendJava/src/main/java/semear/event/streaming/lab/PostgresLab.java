package semear.event.streaming.lab;

import org.apache.avro.Schema;
import org.apache.avro.generic.GenericRecord;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowCallbackHandler;
import org.springframework.stereotype.Component;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class PostgresLab {

    public record Linha(
            String uuid,
            Long id,
            String titulo,
            Long kafkaOffset,
            String syncOrigem,
            Long gravadoEm
    ) {}

    private static final Logger LOGGER = LoggerFactory.getLogger(PostgresLab.class);
    private final JdbcTemplate jdbc;
    private final Map<String, String> upserts = new ConcurrentHashMap<>();

    public PostgresLab(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Map<String, Linha> listar(Modulo modulo) {
        String sql = "SELECT id, uuid, " + modulo.campoTitulo()
                + " AS titulo, kafka_offset, sync_origem, pg_gravado_em FROM " + modulo.tabela();
        Map<String, Linha> registros = new LinkedHashMap<>();
        jdbc.query(sql, (RowCallbackHandler) resultSet -> {
            Timestamp timestamp = resultSet.getTimestamp("pg_gravado_em");
            Object offsetValue = resultSet.getObject("kafka_offset");
            Long offset = offsetValue instanceof Number number ? number.longValue() : null;
            registros.put(resultSet.getString("uuid"), new Linha(
                    resultSet.getString("uuid"),
                    resultSet.getLong("id"),
                    resultSet.getString("titulo"),
                    offset,
                    resultSet.getString("sync_origem"),
                    timestamp != null ? timestamp.getTime() : null));
        });
        return registros;
    }

    public boolean gravar(
            Modulo modulo,
            GenericRecord registro,
            int partition,
            long offset,
            long timestamp,
            String origem) {
        List<Object> argumentos = new ArrayList<>();
        for (Schema.Field campo : modulo.schema().getFields()) {
            Object valor = registro.get(campo.name());
            argumentos.add(valor instanceof CharSequence ? valor.toString() : valor);
        }
        argumentos.add(partition);
        argumentos.add(offset);
        argumentos.add(Timestamp.from(Instant.ofEpochMilli(timestamp)));
        argumentos.add(origem);

        try {
            jdbc.update(upserts.computeIfAbsent(modulo.nome(), ignored -> montarUpsert(modulo)),
                    argumentos.toArray());
            return true;
        } catch (DataIntegrityViolationException ex) {
            LOGGER.warn("Não gravou {} {}: {}",
                    modulo.nome(),
                    registro.get("uuid"),
                    ex.getMostSpecificCause().getMessage());
            return false;
        }
    }

    private String montarUpsert(Modulo modulo) {
        List<String> colunas = new ArrayList<>();
        List<String> valores = new ArrayList<>();
        List<String> atualizacoes = new ArrayList<>();

        for (Schema.Field campo : modulo.schema().getFields()) {
            Referencia referencia = modulo.referencias().stream()
                    .filter(item -> item.campo().equals(campo.name()))
                    .findFirst()
                    .orElse(null);
            String coluna = referencia != null ? referencia.coluna() : campo.name();
            colunas.add(coluna);
            valores.add(referencia != null
                    ? "(SELECT id FROM " + referencia.tabelaRef() + " WHERE uuid = ?)"
                    : "?");
            if (!campo.name().equals("uuid")) {
                atualizacoes.add(coluna + " = EXCLUDED." + coluna);
            }
        }

        for (String metadata : List.of(
                "kafka_partition", "kafka_offset", "kafka_timestamp", "sync_origem")) {
            colunas.add(metadata);
            valores.add("?");
            atualizacoes.add(metadata + " = EXCLUDED." + metadata);
        }

        return "INSERT INTO " + modulo.tabela()
                + " (" + String.join(", ", colunas) + ") VALUES ("
                + String.join(", ", valores)
                + ") ON CONFLICT (uuid) DO UPDATE SET "
                + String.join(", ", atualizacoes);
    }
}

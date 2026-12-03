package semear.event.streaming.lab;

import jakarta.annotation.PreDestroy;
import org.apache.avro.Schema;
import org.apache.avro.generic.GenericData;
import org.apache.avro.generic.GenericRecord;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;

@Service
public class LabService {

    private final ConcurrentMap<String, RegistroMemoria> memoria = new ConcurrentHashMap<>();
    private final KafkaAvroLab kafka;
    private final PostgresLab postgres;
    private final long atrasoSegundos;

    public LabService(
            KafkaAvroLab kafka,
            PostgresLab postgres,
            @Value("${app.lab.atraso-segundos}") long atrasoSegundos) {
        if (atrasoSegundos < 0) {
            throw new IllegalArgumentException("app.lab.atraso-segundos não pode ser negativo");
        }
        this.kafka = kafka;
        this.postgres = postgres;
        this.atrasoSegundos = atrasoSegundos;
    }

    @PreDestroy
    void descartarMemoria() {
        limparMemoria();
    }

    public long atrasoSegundos() {
        return atrasoSegundos;
    }

    public String criar(Modulo modulo, Map<String, Object> dados) {
        GenericRecord registro = converter(modulo, dados);
        long atrasoMs = Math.multiplyExact(atrasoSegundos, 1000);
        RegistroMemoria emMemoria = new RegistroMemoria(modulo, registro, atrasoMs);
        if (memoria.putIfAbsent(emMemoria.uuid, emMemoria) != null) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Já existe um registro com esse UUID aguardando na memória.");
        }
        emMemoria.virtualThread = Thread.ofVirtual()
                .name("lab-" + modulo.nome() + "-" + emMemoria.uuid.substring(0, 8))
                .start(() -> transferir(emMemoria));
        return emMemoria.uuid;
    }

    private void transferir(RegistroMemoria registro) {
        registro.thread = Thread.currentThread().getName();
        try {
            Thread.sleep(Math.max(0, registro.transferirEm - System.currentTimeMillis()));
        } catch (InterruptedException ignored) {
            // A interrupção antecipa a transferência ou encerra o registro descartado.
        }
        if (registro.descartado) {
            return;
        }

        registro.estado = "TRANSFERINDO";
        registro.thread = Thread.currentThread().toString();
        try {
            kafka.publicar(registro.modulo, registro.dado, registro.thread, registro.criadoEm);
            memoria.remove(registro.uuid, registro);
        } catch (Exception ex) {
            registro.estado = "ERRO";
            registro.erro = ex.getMessage() != null ? ex.getMessage() : ex.getClass().getSimpleName();
        }
    }

    public boolean adiantar(Modulo modulo, String uuid) {
        RegistroMemoria registro = memoria.get(uuid);
        if (registro == null || !registro.modulo.equals(modulo)
                || registro.virtualThread == null || !"NA_MEMORIA".equals(registro.estado)) {
            return false;
        }
        registro.virtualThread.interrupt();
        return true;
    }

    public int limparMemoria() {
        int removidos = memoria.size();
        memoria.values().forEach(registro -> {
            registro.descartado = true;
            if (registro.virtualThread != null) {
                registro.virtualThread.interrupt();
            }
        });
        memoria.clear();
        return removidos;
    }

    public Map<String, Integer> gravarNoPostgres(Modulo modulo) {
        Map<String, PostgresLab.Linha> banco = postgres.listar(modulo);
        int importados = 0;
        int ignorados = 0;
        for (MensagemLab mensagem : kafka.lerUltimoDeCadaChave(modulo).values()) {
            PostgresLab.Linha linha = banco.get(mensagem.key());
            if (linha != null && linha.kafkaOffset() != null
                    && linha.kafkaOffset() >= mensagem.offset()) {
                continue;
            }
            if (postgres.gravar(
                    modulo,
                    mensagem.valor(),
                    mensagem.partition(),
                    mensagem.offset(),
                    mensagem.timestamp(),
                    "APP")) {
                importados++;
            } else {
                ignorados++;
            }
        }
        return Map.of("importados", importados, "ignorados", ignorados);
    }

    public List<RegistroLab> listar(Modulo modulo) {
        Map<String, MensagemLab> kafkaRegistros = kafka.lerUltimoDeCadaChave(modulo);
        Map<String, PostgresLab.Linha> banco = postgres.listar(modulo);
        Map<String, RegistroMemoria> memoriaModulo = new LinkedHashMap<>();
        memoria.values().stream()
                .filter(registro -> registro.modulo.equals(modulo))
                .forEach(registro -> memoriaModulo.put(registro.uuid, registro));

        Set<String> uuids = new LinkedHashSet<>(memoriaModulo.keySet());
        uuids.addAll(kafkaRegistros.keySet());
        uuids.addAll(banco.keySet());

        return uuids.stream().map(uuid -> {
            RegistroMemoria emMemoria = memoriaModulo.get(uuid);
            MensagemLab mensagem = kafkaRegistros.get(uuid);
            PostgresLab.Linha linha = banco.get(uuid);
            boolean desatualizado = mensagem != null && linha != null
                    && (linha.kafkaOffset() == null || linha.kafkaOffset() < mensagem.offset());

            String estado;
            if (emMemoria != null) {
                estado = emMemoria.estado;
            } else if (mensagem == null) {
                estado = "SO_POSTGRES";
            } else if (linha == null) {
                estado = "NO_KAFKA";
            } else if (desatualizado) {
                estado = "DESATUALIZADO";
            } else {
                estado = "SINCRONIZADO";
            }

            Object tituloKafka = mensagem != null
                    ? mensagem.valor().get(modulo.campoTitulo())
                    : null;
            Object tituloMemoria = emMemoria != null
                    ? emMemoria.dado.get(modulo.campoTitulo())
                    : null;
            String titulo = tituloMemoria != null
                    ? tituloMemoria.toString()
                    : tituloKafka != null
                            ? tituloKafka.toString()
                            : linha != null ? linha.titulo() : null;

            return new RegistroLab(
                    uuid,
                    titulo,
                    emMemoria != null,
                    mensagem != null,
                    linha != null,
                    desatualizado,
                    estado,
                    emMemoria != null ? emMemoria.erro : null,
                    emMemoria != null
                            ? emMemoria.criadoEm
                            : mensagem != null ? mensagem.criadoEm() : null,
                    emMemoria != null ? emMemoria.transferirEm : null,
                    emMemoria != null
                            ? emMemoria.thread
                            : mensagem != null ? mensagem.thread() : null,
                    mensagem != null ? mensagem.partition() : null,
                    mensagem != null ? mensagem.offset() : null,
                    mensagem != null ? mensagem.timestamp() : null,
                    linha != null ? linha.id() : null,
                    linha != null ? linha.syncOrigem() : null,
                    linha != null ? linha.gravadoEm() : null);
        }).toList();
    }

    private GenericRecord converter(Modulo modulo, Map<String, Object> dados) {
        if (dados == null) {
            throw erro("O corpo da requisição é obrigatório.");
        }
        Map<String, Object> valores = new HashMap<>(dados);
        Set<String> camposConhecidos = new LinkedHashSet<>();
        modulo.schema().getFields().forEach(campo -> camposConhecidos.add(campo.name()));
        for (String recebido : valores.keySet()) {
            if (!camposConhecidos.contains(recebido)) {
                throw erro("Campo desconhecido: " + recebido);
            }
        }
        if (valores.get("uuid") == null || valores.get("uuid").toString().isBlank()) {
            valores.put("uuid", UUID.randomUUID().toString());
        }

        GenericRecord registro = new GenericData.Record(modulo.schema());
        for (Schema.Field campo : modulo.schema().getFields()) {
            Object valor = valores.get(campo.name());
            boolean vazio = valor == null || (valor instanceof String texto && texto.isBlank());
            Schema tipo = tipoNaoNulo(campo.schema());
            if (vazio) {
                if (aceitaNulo(campo.schema())) {
                    registro.put(campo.name(), null);
                } else if (campo.hasDefaultValue()) {
                    registro.put(campo.name(), GenericData.get().getDefaultValue(campo));
                } else {
                    throw erro("Campo obrigatório: " + campo.name());
                }
                continue;
            }
            registro.put(campo.name(), converterValor(campo.name(), tipo, valor));
        }
        return registro;
    }

    private Object converterValor(String campo, Schema tipo, Object valor) {
        try {
            return switch (tipo.getType()) {
                case STRING -> {
                    if (!(valor instanceof CharSequence texto)) {
                        throw erro("Valor inválido em " + campo + ": esperado texto.");
                    }
                    yield texto.toString();
                }
                case INT -> {
                    if (!(valor instanceof Number)) {
                        throw erro("Valor inválido em " + campo + ": esperado número inteiro.");
                    }
                    yield new BigDecimal(valor.toString()).intValueExact();
                }
                case LONG -> {
                    if (!(valor instanceof Number)) {
                        throw erro("Valor inválido em " + campo + ": esperado número inteiro.");
                    }
                    yield new BigDecimal(valor.toString()).longValueExact();
                }
                case DOUBLE -> {
                    if (!(valor instanceof Number)) {
                        throw erro("Valor inválido em " + campo + ": esperado número.");
                    }
                    double numero = ((Number) valor).doubleValue();
                    if (!Double.isFinite(numero)) {
                        throw erro("Valor inválido em " + campo + ": número fora do intervalo.");
                    }
                    yield numero;
                }
                case BOOLEAN -> {
                    if (!(valor instanceof Boolean)) {
                        throw erro("Valor inválido em " + campo + ": esperado verdadeiro/falso.");
                    }
                    yield valor;
                }
                default -> throw erro("Tipo Avro sem suporte em " + campo + ": " + tipo.getType());
            };
        } catch (ArithmeticException ex) {
            throw erro("Valor fora do intervalo ou com casas decimais inválidas em " + campo + ".");
        } catch (NumberFormatException ex) {
            throw erro("Valor numérico inválido em " + campo + ".");
        }
    }

    private boolean aceitaNulo(Schema schema) {
        return schema.getType() == Schema.Type.NULL
                || (schema.getType() == Schema.Type.UNION
                && schema.getTypes().stream().anyMatch(tipo -> tipo.getType() == Schema.Type.NULL));
    }

    private Schema tipoNaoNulo(Schema schema) {
        if (schema.getType() != Schema.Type.UNION) {
            return schema;
        }
        return schema.getTypes().stream()
                .filter(tipo -> tipo.getType() != Schema.Type.NULL)
                .findFirst()
                .orElseThrow(() -> erro("Schema Avro sem tipo não nulo."));
    }

    private ResponseStatusException erro(String mensagem) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, mensagem);
    }
}

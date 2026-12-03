package semear.event.streaming.lab;

import org.apache.avro.Schema;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.io.InputStream;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

@Component
public class ModuloRegistry {

    private static final Pattern IDENTIFICADOR = Pattern.compile("[a-z][a-z0-9_]*");
    private static final Pattern TOPICO = Pattern.compile("[a-z][a-z0-9._-]*");
    private final Map<String, Modulo> modulos = new LinkedHashMap<>();

    public ModuloRegistry() throws IOException {
        adicionar(new Modulo(
                "escolas", "Escolas", "nome", "lab-escolas", "escolas",
                carregarSchema("escola.avsc"), List.of()));
        adicionar(new Modulo(
                "enderecos", "Endereços", "logradouro", "lab-enderecos", "enderecosescolas",
                carregarSchema("endereco-escola.avsc"),
                List.of(new Referencia("escola_uuid", "escolaid", "escolas"))));
        adicionar(new Modulo(
                "professores", "Professores", "nome", "lab-professores", "professores",
                carregarSchema("professor.avsc"),
                List.of(new Referencia("escola_uuid", "escolaid", "escolas"))));
    }

    private void adicionar(Modulo modulo) {
        validarIdentificador(modulo.nome());
        if (!TOPICO.matcher(modulo.topico()).matches()) {
            throw new IllegalArgumentException("Nome de tópico inválido: " + modulo.topico());
        }
        validarIdentificador(modulo.tabela());
        validarIdentificador(modulo.campoTitulo());
        if (modulo.schema().getField(modulo.campoTitulo()) == null) {
            throw new IllegalStateException(
                    "Campo de título ausente no schema do módulo " + modulo.nome());
        }
        for (Referencia referencia : modulo.referencias()) {
            validarIdentificador(referencia.coluna());
            validarIdentificador(referencia.tabelaRef());
            if (modulo.schema().getField(referencia.campo()) == null) {
                throw new IllegalStateException(
                        "Campo de referência ausente no schema do módulo " + modulo.nome());
            }
        }
        if (modulos.putIfAbsent(modulo.nome(), modulo) != null) {
            throw new IllegalStateException("Módulo duplicado: " + modulo.nome());
        }
    }

    private void validarIdentificador(String valor) {
        if (valor == null || !IDENTIFICADOR.matcher(valor).matches()) {
            throw new IllegalArgumentException("Identificador de módulo inválido: " + valor);
        }
    }

    private Schema carregarSchema(String arquivo) throws IOException {
        try (InputStream input = new ClassPathResource("lab/schemas/" + arquivo).getInputStream()) {
            return new Schema.Parser().parse(input);
        }
    }

    public Modulo get(String nome) {
        Modulo modulo = modulos.get(nome);
        if (modulo == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Módulo desconhecido: " + nome);
        }
        return modulo;
    }

    public Collection<Modulo> todos() {
        return List.copyOf(modulos.values());
    }
}
